import { contentLanguageName, type ContentLanguage } from "@shared/contentLanguages";

export function editorLanguageInstruction(language: ContentLanguage = "en") {
  return `Write all new or rewritten text in ${contentLanguageName(language)}, even if the instructions, examples or source text use another language. This includes titles, subjects, suggestions, headings, body copy and button labels. Do not translate proper names, URLs, codes, merge tags, markup, JSON keys or enum values. Keep unrelated content unchanged on edits.`;
}
