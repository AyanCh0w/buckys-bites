export async function signInWithApple(): Promise<never> {
  throw new Error("Sign in with Apple is available in the iPhone app.");
}

export function onAppleCredentialRevoked(
  _onRevoke: () => void,
): (() => void) | undefined {
  return undefined;
}
