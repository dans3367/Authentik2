import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { Loader2, ChevronLeft, ChevronRight, Calendar, Globe, Monitor, FileText } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

interface FormResponse {
  id: string;
  formId: string;
  responseData: string;
  submittedAt: string;
  ipAddress?: string;
  userAgent?: string;
}

interface FormResponsesProps {
  formId: string;
  formTitle: string;
  isOpen: boolean;
  onClose: () => void;
}

interface FormElement {
  id: string;
  type: string;
  label?: string;
  placeholder?: string;
}

export function FormResponses({ formId, formTitle, isOpen, onClose }: FormResponsesProps) {
  const { t, i18n } = useTranslation();
  const [page, setPage] = useState(1);
  const limit = 10;

  // Fetch form responses
  const { data, isLoading, error } = useQuery({
    queryKey: [`/api/forms/${formId}/responses`, page],
    queryFn: async () => {
      const response = await apiRequest('GET', `/api/forms/${formId}/responses?page=${page}&limit=${limit}`);
      return response.json();
    },
    enabled: isOpen && !!formId,
  });

  // Fetch form details to get field labels
  const { data: formData } = useQuery({
    queryKey: [`/api/forms/${formId}`],
    queryFn: async () => {
      const response = await apiRequest('GET', `/api/forms/${formId}`);
      return response.json();
    },
    enabled: isOpen && !!formId,
  });

  const responses: FormResponse[] = data?.responses || [];
  const pagination = data?.pagination || { page: 1, pages: 1, total: 0 };

  // Parse form elements to get field labels
  const getFieldLabels = (): Record<string, string> => {
    if (!formData?.formData) return {};
    try {
      const parsed = JSON.parse(formData.formData);
      const elements: FormElement[] = parsed.elements || [];
      const labels: Record<string, string> = {};
      elements.forEach((el) => {
        if (el.id && el.label) {
          labels[el.id] = el.label;
        }
      });
      return labels;
    } catch {
      return {};
    }
  };

  const fieldLabels = getFieldLabels();

  // Parse response data and render it
  const renderResponseData = (responseDataStr: string) => {
    try {
      const data = JSON.parse(responseDataStr);
      if (typeof data === 'object' && data !== null) {
        return (
          <div className="space-y-2">
            {Object.entries(data).map(([key, value]) => {
              const label = fieldLabels[key] || key;
              const displayValue = typeof value === 'object' ? JSON.stringify(value) : String(value);
              return (
                <div key={key} className="flex flex-col">
                  <span className="text-xs font-medium text-muted-foreground">{label}</span>
                  <span className="text-sm text-foreground">{displayValue || '—'}</span>
                </div>
              );
            })}
          </div>
        );
      }
      return <span className="text-sm text-muted-foreground">{responseDataStr}</span>;
    } catch {
      return <span className="text-sm text-muted-foreground">{responseDataStr}</span>;
    }
  };

  // Format date
  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString(i18n.language, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Parse user agent for display
  const parseUserAgent = (ua?: string) => {
    if (!ua) return 'Unknown';
    if (ua.includes('Chrome')) return 'Chrome';
    if (ua.includes('Firefox')) return 'Firefox';
    if (ua.includes('Safari')) return 'Safari';
    if (ua.includes('Edge')) return 'Edge';
    return 'Browser';
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="forms-dialog forms-responses max-w-4xl flex flex-col" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2 text-left">
            <span>{t("formsPage.responseTitle", { title: formTitle })}</span>
            {data && (
              <span className="rounded-full bg-muted px-3 py-1 text-sm tracking-normal">
                {Number(pagination.total).toLocaleString(i18n.language)}
              </span>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-auto">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-foreground" />
              <span className="ml-3 text-muted-foreground">{t("common.loading")}</span>
            </div>
          ) : error ? (
            <div className="text-center py-12">
              <p className="text-red-600 dark:text-red-400">{t("formsPage.responseError")}</p>
            </div>
          ) : responses.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="h-12 w-12 mx-auto text-gray-400 mb-4" />
              <p className="text-muted-foreground">{t("formsPage.noResponses")}</p>
              <p className="text-sm text-muted-foreground mt-1">
                {t("formsPage.responseHint")}
              </p>
            </div>
          ) : (
            <Accordion type="single" collapsible className="space-y-2">
              {responses.map((response, index) => (
                <AccordionItem
                  key={response.id}
                  value={response.id}
                  className="border border-border rounded-2xl overflow-hidden"
                >
                  <AccordionTrigger className="px-4 py-3 hover:bg-muted hover:no-underline">
                    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 w-full pr-3 text-left">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-muted-foreground">
                          #{(page - 1) * limit + index + 1}
                        </span>
                        <div className="flex items-center gap-2 text-sm text-foreground">
                          <Calendar className="h-4 w-4" />
                          {formatDate(response.submittedAt)}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        {response.ipAddress && (
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Globe className="h-3 w-3" />
                            {response.ipAddress}
                          </div>
                        )}
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Monitor className="h-3 w-3" />
                          {parseUserAgent(response.userAgent)}
                        </div>
                      </div>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="px-4 pb-4">
                    <div className="rounded-xl bg-muted p-4">
                      {renderResponseData(response.responseData)}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          )}
        </div>

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border">
            <span className="text-sm text-muted-foreground">
              {t("formsPage.page", { page: pagination.page, pages: pagination.pages })}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                <ChevronLeft className="h-4 w-4 mr-1" />
                {t("common.previous")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}
                disabled={page >= pagination.pages}
              >
                {t("common.next")}
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
