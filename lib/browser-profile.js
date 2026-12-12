// Keep the original keys for guests, including people who used the site before sign-in.
export function browserProfile(accountKey) {
  const suffix = accountKey ? `:${accountKey}` : '';
  return {
    historyKey: `personal${suffix}`,
    draftKey: `jee-next-draft-v1${suffix}`,
    targetDefaultsKey: `jee-target-defaults-v1${suffix}`,
  };
}
