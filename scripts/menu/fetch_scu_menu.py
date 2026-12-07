#!/usr/bin/env python3
"""Collect public SCU café menus and build a cumulative nutrition catalog."""

import argparse
from collections import defaultdict
from datetime import date, datetime, timezone
import hashlib
import html
import json
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

BASE = "https://scudining.cafebonappetit.com/"
CAFE_LINK = re.compile(r'href="https://scudining\.cafebonappetit\.com/cafe/([\w-]+)/" class="site-panel__cafenav-itemlink"')
DAY_LINK = re.compile(r'href="https://scudining\.cafebonappetit\.com/cafe/([\w-]+)/(\d{4}-\d{2}-\d{2})/" class="site-panel__cafenav-itemlink"')
ITEMS = re.compile(r"Bamco\.menu_items\s*=\s*")
DAYPART = re.compile(r"Bamco\.dayparts\['[^']+'\]\s*=\s*")
FIELDS = (
    "description", "ingredients", "nutrition", "nutrition_details", "nutrition_link",
    "sizes", "options", "recipes", "cor_icon", "ordered_cor_icon",
)

def normalized(label):
    return " ".join(html.unescape(label).casefold().split())

def fetch(url):
    result = subprocess.run(
        ["curl", "--fail", "--location", "--silent", "--show-error", "--max-time", "35",
         "--retry", "2", "--retry-max-time", "60", "--write-out", "\n%{url_effective}", url],
        check=True, capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    content, effective_url = result.stdout.rsplit("\n", 1)
    if urlsplit(effective_url).netloc != urlsplit(BASE).netloc:
        raise ValueError(f"Unexpected destination {effective_url}")
    return content, effective_url

def publication_dates(page):
    return {
        (cafe, date.fromisoformat(day))
        for cafe, day in DAY_LINK.findall(page)
    }

def plain_text(markup):
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", markup)).split())

def cafe_information(page, day):
    panel = re.search(r'<div class="site-panel__cafeinfo-inner">(.*?)</section>', page, re.S)
    if not panel:
        return {}
    def field(pattern):
        match = re.search(pattern, panel[1], re.S)
        return match[1] if match else ""
    def rows(markup):
        return [
            {"label": plain_text(label), "value": plain_text(value)}
            for label, value in re.findall(
                r"""<span[^>]*class=["']dotted-leader-content pull-left["'][^>]*>([^<]*)</span>\s*"""
                r"""<span[^>]*class=["']dotted-leader-content pull-right["'][^>]*>([^<]*)</span>""", markup, re.S)
        ]
    daily = rows(field(r'<ul class="site-panel__cafeinfo-hours">(.*?)</ul>'))
    weekly = rows(field(r'>Weekly Schedule</p>\s*<ul[^>]*>(.*?)</ul>'))
    if not daily:
        weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
        for row in weekly:
            span = re.fullmatch(r"([A-Za-z]{3})(?:[-–]([A-Za-z]{3}))?,\s*(.+)", row["value"])
            if not span:
                continue
            first, last, hours = span.groups()
            if first not in weekdays or (last or first) not in weekdays:
                continue
            start, end = weekdays.index(first), weekdays.index(last or first)
            if (day.weekday() - start) % 7 <= (end - start) % 7:
                daily.append({"label": row["label"], "value": hours})
    return {
        "name": plain_text(field(r'<h2[^>]*site-panel__cafeinfo-title[^>]*>(.*?)</h2>')),
        "summary": plain_text(field(r'<div class="site-panel__cafeinfo-summary"[^>]*>(.*?)</div>')),
        "daily": daily,
        "weekly": weekly,
        "special": [plain_text(block) for block in re.findall(
            r"""<div[^>]*class=["']cafe-hours-special["'][^>]*>(.*?)</div>""", panel[1], re.S)],
    }

def published_closure(page, day):
    """Only a dated Café Closed notice can override published dayparts."""
    for block in re.findall(r'''<div[^>]*class=["']cafe-hours-special["'][^>]*>(.*?)</div>''', page, re.S):
        reason = re.search(r'''<i[^>]*class=["']cafe-hour-message["'][^>]*>([^<]+)</i>''', block)
        for row in re.findall(r'<li[^>]*>(.*?)</li>', block, re.S):
            text = html.unescape(re.sub(r'<[^>]+>', ' ', row))
            match = re.search(r'Caf[eé]\s+Closed\s+([A-Za-z]+)\s+(\d{1,2})(?:,?\s+(\d{4}))?(?:\s*[-–]\s*(?:([A-Za-z]+)\s+)?(\d{1,2})(?:,?\s+(\d{4}))?)?\s*$', text, re.I)
            if not match:
                continue
            month, start, start_year, end_month, end, end_year = match.groups()
            for year in (day.year - 1, day.year):
                first = datetime.strptime(f'{start_year or year} {month} {start}', '%Y %B %d').date()
                last = datetime.strptime(f'{end_year or start_year or year} {end_month or month} {end or start}', '%Y %B %d').date()
                if last < first and not end_year:
                    last = last.replace(year=last.year + 1)
                if first <= day <= last:
                    return 'Closed for ' + plain_text(reason[1]) if reason else 'Closed today'
    return None

def parse_menu(page, url, effective_url, cafe, day):
    if urlsplit(effective_url).path.rstrip("/") != urlsplit(url).path.rstrip("/"):
        raise ValueError(f"Dated menu redirected to {effective_url}")
    if "site-panel__cafenav-days-trigger" not in page:
        raise ValueError("Café menu navigation could not be verified")
    canonical = re.search(r'<link rel="canonical" href="([^"]+)"', page)
    if canonical and canonical[1] != f"{BASE}cafe/{cafe}/":
        raise ValueError("Unexpected café on the menu page")
    info = cafe_information(page, day)
    request_path = re.search(r'name="_wp_http_referer" value="([^"]+)"', page)
    if request_path and request_path[1] != urlsplit(url).path:
        raise ValueError("The website returned a different service date")
    closure = published_closure(page, day)
    if not closure and info.get("daily") and all(row["label"].casefold() in {"closed", "café closed", "cafe closed"}
                           for row in info.get("daily", [])):
        closure = "Closed today"
    if closure:
        if not request_path and (cafe, day) not in publication_dates(page):
            raise ValueError("Closure date could not be verified")
        return {
            "cafe": cafe, "date": day.isoformat(), "source": url,
            "fetched_at": datetime.now(timezone.utc).isoformat(),
            "status": "closed", "closure_message": closure, "cafe_info": info,
            "items": {}, "placements": {},
        }
    observed_dates = set(re.findall(r'data-end-date="(\d{4}-\d{2}-\d{2})"', page))
    item_match = ITEMS.search(page)
    if observed_dates and observed_dates != {day.isoformat()}:
        raise ValueError(f"Dated menu could not be verified (page dates: {sorted(observed_dates)})")
    if not observed_dates and not (request_path and info.get("name") and "</html>" in page):
        raise ValueError("No verified dated café information on this page")

    decoder = json.JSONDecoder()
    items = decoder.raw_decode(page, item_match.end())[0] if item_match else {}
    if items == [] and not observed_dates:
        items = {}
    if not isinstance(items, dict):
        raise ValueError("Unexpected menu item data")
    dayparts = [decoder.raw_decode(page, match.end())[0] for match in DAYPART.finditer(page)]
    panel_ids = set(re.findall(r'data-daypart-id="([^"]+)"', page))
    if (bool(dayparts) != bool(observed_dates) or panel_ids.difference(str(part["id"]) for part in dayparts)
            or (dayparts and not item_match)):
        raise ValueError("Incomplete dated menu")
    stations = defaultdict(list)
    for part in dayparts:
        for station in part["stations"]:
            for item_id in station["items"]:
                placement = {
                    "daypart": part["label"], "station": station["label"],
                    "start": part["starttime"], "end": part["endtime"],
                }
                if placement not in stations[str(item_id)]:
                    stations[str(item_id)].append(placement)
    if set(stations) != set(items):
        raise ValueError("Menu items and dated placements do not match")
    return {
        "cafe": cafe,
        "date": day.isoformat(),
        "source": url,
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        "status": "menu" if items else "no_menu_posted",
        "cafe_info": info,
        "items": items,
        "placements": dict(stations),
    }

def save_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporary.replace(path)

def build_catalog(output):
    catalog = {}
    for path in sorted((output / "snapshots").glob("*/*.json")):
        snapshot = json.loads(path.read_text())
        for item_id, item in snapshot["items"].items():
            label = html.unescape(item["label"]).strip()
            fields = {key: item.get(key) for key in FIELDS}
            # ID churn across days must not create duplicates. Different published servings,
            # formulas, or nutrition facts must stay separate even when labels match.
            fingerprint_fields = {**fields, "label": normalized(label)}
            sizes = fields["sizes"]
            if isinstance(sizes, list):
                fingerprint_fields["sizes"] = [
                    {key: value for key, value in size.items() if key != "price"}
                    if isinstance(size, dict) else size
                    for size in sizes
                ]
            signature = json.dumps(fingerprint_fields, ensure_ascii=False, sort_keys=True)
            key = hashlib.sha256(signature.encode()).hexdigest()
            if key not in catalog:
                catalog[key] = {
                    "key": key, "name": label, **fields,
                    "has_ingredients": bool(fields["ingredients"]),
                    "has_nutrition_details": bool(fields["nutrition_details"]),
                    "occurrences": [],
                }
            catalog[key]["occurrences"].append({
                "cafe": snapshot["cafe"], "date": snapshot["date"], "source": snapshot["source"],
                "fetched_at": snapshot["fetched_at"], "site_item_id": item_id,
                "placements": snapshot["placements"].get(item_id, []),
            })
    entries = sorted(catalog.values(), key=lambda row: (normalized(row["name"]), row["key"]))
    save_json(output / "nutrition-catalog.json", entries)
    return len(entries)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    dates = parser.add_mutually_exclusive_group()
    dates.add_argument("--date", action="append", type=date.fromisoformat, help="ISO date, repeatable")
    dates.add_argument("--published", action="store_true", help="Collect all dates linked by each café's menu")
    parser.add_argument("--cafe", action="append", help="Café slug, repeatable. Defaults to all SCU cafés.")
    parser.add_argument("--output", type=Path, default=Path("data/menu/scu-catalog"))
    parser.add_argument("--fixture-dir", type=Path, help="Use dated, saved HTML pages for offline verification")
    args = parser.parse_args()

    if args.fixture_dir and (not args.date or len(args.date) != 1 or not args.cafe):
        parser.error("--fixture-dir requires one --date and explicit --cafe values")
    try:
        cafes = list(dict.fromkeys(args.cafe or CAFE_LINK.findall(fetch(BASE)[0])))
        if not cafes or any(not re.fullmatch(r"[\w-]+", cafe) for cafe in cafes):
            raise ValueError("No valid café slugs found")
    except (ValueError, OSError, subprocess.SubprocessError) as error:
        parser.exit(1, f"Could not discover cafés: {error}\n")

    results = []
    for cafe in cafes:
        try:
            if args.published:
                index, _ = fetch(f"{BASE}cafe/{cafe}/")
                days = sorted(day for slug, day in publication_dates(index) if slug == cafe)
                if not days:
                    raise ValueError("No dates discovered for this café")
            else:
                days = sorted(set(args.date or [datetime.now(ZoneInfo("America/Los_Angeles")).date()]))
        except (ValueError, OSError, subprocess.SubprocessError) as error:
            results.append({"cafe": cafe, "status": "error", "error": str(error)})
            continue

        for day in days:
            url = f"{BASE}cafe/{cafe}/{day.isoformat()}/"
            try:
                if args.fixture_dir:
                    page = (args.fixture_dir / f"scu-{cafe}.html").read_text()
                    effective_url = url
                else:
                    page, effective_url = fetch(url)
                snapshot = parse_menu(page, url, effective_url, cafe, day)
                save_json(args.output / "snapshots" / cafe / f"{day}.json", snapshot)
                results.append({
                    "cafe": cafe, "date": day.isoformat(), "source": url,
                    "status": snapshot["status"], "items": len(snapshot["items"]),
                })
            except (ValueError, OSError, subprocess.SubprocessError, KeyError, TypeError) as error:
                results.append({
                    "cafe": cafe, "date": day.isoformat(), "source": url,
                    "status": "error", "error": str(error),
                })

    count = build_catalog(args.output)
    failures = sum(row["status"] == "error" for row in results)
    save_json(args.output / "latest-run.json", {
        "catalog_records": count, "errors": failures, "fixture_mode": bool(args.fixture_dir),
        "results": results,
    })
    for row in results:
        print(row["cafe"], row.get("date", ""), row["status"], row.get("items", row.get("error", "")))
    print(f"{count} distinct published records in the cumulative catalog.")
    return 1 if failures else 0

if __name__ == "__main__":
    sys.exit(main())
