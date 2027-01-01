// These values are also used by birthday card artwork and existing custom fields.
export const contactGenders = ["Male", "Female", "Non-binary", "Other", "Prefer not to say"] as const;
export type ContactGender = typeof contactGenders[number];

export function isContactGender(value: unknown): value is ContactGender {
  return contactGenders.some(option => option === value);
}

export function genderField<T extends { name: string; label: string }>(fields: T[]): T | undefined {
  return fields.find(field => field.name?.trim().toLowerCase() === "gender")
    ?? fields.find(field => field.label?.trim().toLowerCase() === "gender");
}
