function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function getApiErrorMessage(err: unknown, fallback: string): string {
  if (!isRecord(err) || !isRecord(err.response) || !isRecord(err.response.data)) {
    return fallback;
  }

  const { details, error } = err.response.data;
  if (Array.isArray(details)) {
    const messages = details.filter((detail): detail is string => typeof detail === 'string');
    if (messages.length > 0) {
      return messages.join('; ');
    }
  }

  return typeof error === 'string' && error ? error : fallback;
}
