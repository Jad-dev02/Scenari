import { FORMAT_INFO, type TargetFormat } from "@/lib/scenari";

/** Escape delimiters so pasted text cannot terminate its untrusted-data region. */
export function escapePromptData(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function conversionPromptData(input: string, format: TargetFormat, page?: { baseUrl?: string; domContext?: string }): string {
  return `Target: ${FORMAT_INFO[format].prompt}\n<user_story>\n${escapePromptData(input)}\n</user_story>\n<base_url>\n${escapePromptData(page?.baseUrl?.trim() ?? "")}\n</base_url>\n<dom_context>\n${escapePromptData(page?.domContext?.trim() ?? "")}\n</dom_context>`;
}