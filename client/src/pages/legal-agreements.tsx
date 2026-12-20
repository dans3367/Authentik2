import { useTranslation } from 'react-i18next';
import { Scale, Shield, FileText, Mail, Cookie, Database, ArrowUpRight, MessageSquare } from 'lucide-react';
import { Link } from 'wouter';
import { LegalHero } from '@/components/LegalDocument';

const legalDocuments = [
  {
    title: 'Communications Service Agreement',
    description: 'Governs your use of email, SMS, and telephone communications sent through the platform. Covers your full compliance responsibilities under CAN-SPAM, CASL, GDPR, TCPA, and all other applicable communications laws.',
    href: '/communications-service-agreement',
    icon: MessageSquare,
    tone: 'lilac',
  },
  {
    title: 'Privacy & Security Statement',
    description: 'How we collect, process, store, and protect your personal data. Covers marketing consent, phone/SMS charges, data sharing, and your rights under GDPR, CCPA, and other regulations.',
    href: '/privacy-security',
    icon: Shield,
    tone: 'blue',
  },
  {
    title: 'Terms of Service',
    description: 'The agreement governing your use of the Authentik platform, including account responsibilities, permitted use, payment, liability, and dispute resolution.',
    href: '/terms-of-service',
    icon: Scale,
    tone: 'peach',
  },
  {
    title: 'Acceptable Use Policy',
    description: 'Rules for responsible use of the platform covering email and SMS compliance, prohibited content, communication standards, and enforcement procedures.',
    href: '/acceptable-use',
    icon: FileText,
    tone: 'green',
  },
  {
    title: 'Data Processing Agreement',
    description: 'How Zendwise LLC processes personal data on your behalf as a data processor, including security measures, sub-processors, breach notification, and international transfers.',
    href: '/data-processing',
    icon: Database,
    tone: 'pink',
  },
  {
    title: 'Cookie Policy',
    description: 'Details about cookies and similar tracking technologies used on the platform, including types, purposes, third-party cookies, and how to manage your preferences.',
    href: '/cookie-policy',
    icon: Cookie,
    tone: 'yellow',
  },
];

export default function LegalAgreementsPage() {
  const { i18n } = useTranslation();
  const currentYear = new Date().getFullYear();

  return (
    <div className="nl-width nl-page legal-page lg-index">
      <LegalHero
        title="Legal Agreements"
        subtitle={new Intl.DateTimeFormat(i18n.language, { dateStyle: "full" }).format(new Date())}
        actions={
          <a href="mailto:support@zendwise.com" className="nl-btn">
            <Mail size={16} />
            Contact Support
          </a>
        }
      />
      <p className="lg-updated">
        Review the legal documents that govern the use of the Authentik platform and the services provided by Zendwise
        LLC. These documents cover privacy, terms, acceptable use, data processing, and cookies.
      </p>

      {/* Document Cards */}
      <ul className="lg-cards">
        {legalDocuments.map((doc) => {
          const Icon = doc.icon;
          return (
            <li key={doc.href} data-tone={doc.tone}>
              <Link href={doc.href}>
                <span className="lg-card-icon">
                  <Icon size={21} />
                </span>
                <h2>{doc.title}</h2>
                <p>{doc.description}</p>
                <span className="lg-card-open">
                  Read
                  <ArrowUpRight size={16} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      {/* Contact Support */}
      <section className="lg-help" aria-labelledby="lg-help-title">
        <span className="lg-card-icon">
          <Mail size={21} />
        </span>
        <div>
          <h2 id="lg-help-title">Questions?</h2>
          <p>
            If you have any questions about these legal documents or need further clarification, please contact our
            support team.
          </p>
        </div>
        <a href="mailto:support@zendwise.com" className="nl-btn nl-primary">
          <Mail size={16} />
          support@zendwise.com
        </a>
      </section>

      {/* Footer Attribution */}
      <footer className="lg-footer">
        <div>
          <p>&copy; {currentYear} Zendwise LLC. All rights reserved.</p>
          <p>Infrastructure &amp; email delivery services provided by Zendwise LLC on behalf of the Client.</p>
        </div>
        <p>GDPR · CCPA/CPRA · CAN-SPAM · TCPA · CASL</p>
      </footer>
    </div>
  );
}
