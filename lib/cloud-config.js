export function cloudStorageConfigured() {
  return Boolean(process.env.DATABASE_URL);
}
