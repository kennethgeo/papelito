// Stand-in for the account context in the component harness: records each call, changes nothing.
type Call = { name: string; args: unknown[] };
const calls: Call[] = [];
const ok = (name: string) => async (...args: unknown[]) => {
  calls.push({ name, args });
  return { success: true };
};
const account = {
  extraThemesEnabled: false,
  deleteExchange: ok("deleteExchange"),
  transferExchangeOrganizer: ok("transferExchangeOrganizer"),
  updateExchangeLifecycle: ok("updateExchangeLifecycle"),
  updateExchangeTheme: ok("updateExchangeTheme"),
};
(window as unknown as { __papelitoCalls: Call[] }).__papelitoCalls = calls;
export function useOptionalRealData() {
  return account as never;
}
