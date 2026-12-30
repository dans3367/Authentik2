export const emailCategories = [
  { key: 'marketing', type: 'marketing', name: 'Promotions', description: 'Special offers, discounts and product announcements.' },
  { key: 'birthdays', type: 'birthdays', name: 'Birthdays', description: 'Birthday cards and invitations to share your birthday.' },
  { key: 'newsletters', type: 'newsletters', name: 'Newsletters', description: 'News, regular updates and digests.' },
  { key: 'customerEngagement', type: 'customer_engagement', name: 'Personal messages', description: 'Annual check-ins and loyalty messages.' },
  { key: 'surveysForms', type: 'surveys_forms', name: 'Surveys and forms', description: 'Feedback requests and form follow-ups.' },
] as const;

export type EmailPreferences = Record<typeof emailCategories[number]['key'], boolean>;

type BirthdayPreferences = {
  prefBirthdays?: boolean | null;
  prefCustomerEngagement?: boolean | null;
  birthdayUnsubscribedAt?: Date | string | null;
};

// birthdayEmailEnabled controls automatic scheduling, independently of consent.
export function acceptsBirthdays(contact: BirthdayPreferences) {
  return !contact.birthdayUnsubscribedAt && (contact.prefBirthdays ?? contact.prefCustomerEngagement) === true;
}

export const noSubscriptions: EmailPreferences = {
  marketing: false, birthdays: false, newsletters: false, customerEngagement: false, surveysForms: false,
};

export function emailPreferences(contact: BirthdayPreferences & {
  status: string;
  prefMarketing: boolean;
  prefNewsletters: boolean;
  prefSurveysForms: boolean;
}): EmailPreferences {
  if (contact.status === 'unsubscribed') return noSubscriptions;
  return {
    marketing: contact.prefMarketing,
    birthdays: acceptsBirthdays(contact),
    newsletters: contact.prefNewsletters,
    customerEngagement: contact.prefCustomerEngagement === true,
    surveysForms: contact.prefSurveysForms,
  };
}
