export function jsonText(data: unknown): string {
  return JSON.stringify(data, null, 2);
}

export function toolError(message: string, detail?: unknown): { content: { type: "text"; text: string }[]; isError: true } {
  const body =
    detail !== undefined
      ? `${message}\n\n${jsonText(detail)}`
      : message;
  return {
    content: [{ type: "text", text: body }],
    isError: true,
  };
}

export function toolOk(data: unknown): { content: { type: "text"; text: string }[] } {
  return {
    content: [{ type: "text", text: jsonText(data) }],
  };
}
