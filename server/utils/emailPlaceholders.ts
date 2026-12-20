/**
 * Shared email placeholder replacement utility.
 *
 * Replaces template placeholders (e.g. {{first_name}}, {{company_name}})
 * with actual contact/company data. Handles both HTML body and subject lines.
 * HTML escaping is enabled by default. Subjects can request plain text.
 */

function escapeHtml(str: string): string {
    return str.replace(/[&<>"']/g, (c: string) => {
        switch (c) {
            case '&':
                return '&amp;';
            case '<':
                return '&lt;';
            case '>':
                return '&gt;';
            case '"':
                return '&quot;';
            case "'":
                return '&#39;';
            default:
                return c;
        }
    });
}

export interface EmailContactInfo {
    firstName?: string | null;
    lastName?: string | null;
    email?: string | null;
}

export function birthdayCardSubject(firstName?: string | null): string {
    const name = typeof firstName === 'string' ? firstName.trim().replace(/\s+/g, ' ') : '';
    return name && !name.includes('@') ? `Happy Birthday, ${name}!` : 'Happy Birthday!';
}

/**
 * Replace template placeholders with actual contact/company data.
 *
 * Supported placeholders:
 * - {{first_name}} / {{firstName}}
 * - {{last_name}} / {{lastName}}
 * - {{full_name}} / {{fullName}}
 * - {{email}}
 * - {{company_name}} / {{companyName}}
 * - {customer_name} (legacy single-brace variant)
 */
export function replaceEmailPlaceholders(
    text: string,
    contact: EmailContactInfo,
    companyName?: string,
    html = true,
    business?: { phone?: string | null; address?: string | null; officeHours?: string; unsubscribeUrl?: string },
): string {
    // Omit the comma as well as the placeholder when the preset has no name.
    if (!contact.firstName?.trim() && /^Happy Birthday, \{\{\s*first_?name\s*\}\}!$/i.test(text)) {
        return birthdayCardSubject();
    }

    const values: Record<string, string> = {
        firstname: contact.firstName || '',
        lastname: contact.lastName || '',
        fullname: `${contact.firstName || ''} ${contact.lastName || ''}`.trim(),
        email: contact.email || '',
        companyname: companyName || '',
    };
    if (business) {
        values.phone = business.phone || '';
        values.address = business.address || '';
        values.officehours = business.officeHours || '';
        values.unsubscribeurl = business.unsubscribeUrl || '';
    }
    return text.replace(/\{\{\s*(first_?name|last_?name|full_?name|email|company_?name|phone|address|office_hours|unsubscribe_url)\s*\}\}|\{(?:customer_name|first_name)\}/gi,
        (token, key?: string) => {
            const value = values[key?.toLowerCase().replace('_', '') || 'firstname'];
            if (value === undefined) return token;
            return html ? escapeHtml(value) : value;
        });
}
