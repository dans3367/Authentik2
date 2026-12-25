import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { sanitizeHtmlForPreview } from "@/utils/sanitize-html";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { FileText, Search, Star } from "lucide-react";
import "./tasky-forms.css";

interface Template {
  id: string;
  name: string;
  channel: string;
  category: string;
  subjectLine: string;
  preview?: string | null;
  body: string;
  usageCount: number;
  isFavorite: boolean;
  tags: string[];
}

interface TemplateSelectorProps {
  onSelect: (template: { subject: string; content: string }) => void;
  trigger?: React.ReactNode;
  channel?: string; // Filter by channel (e.g., 'individual')
}



export function TemplateSelector({ onSelect, trigger, channel }: TemplateSelectorProps) {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [channelFilter] = useState<string>(channel || "all");

  // Fetch templates (all channels, filter client-side or via API)
  const activeChannel = channelFilter === "all" ? undefined : channelFilter;
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["/api/templates", { search: searchTerm, channel: activeChannel, limit: 100 }],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (searchTerm) params.append("search", searchTerm);
      if (activeChannel) params.append("channel", activeChannel);
      params.append("limit", "100");

      const res = await apiRequest("GET", `/api/templates?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load templates");
      return res.json();
    },
    enabled: open,
  });

  const templates = data?.templates || [];

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setSelectedTemplate(null);
      setSearchTerm("");
    }
  };

  const handleUseTemplate = () => {
    if (selectedTemplate) {
      onSelect({
        subject: selectedTemplate.subjectLine,
        content: selectedTemplate.body,
      });
      handleOpenChange(false);
    }
  };

  const getChannelBadgeColor = (channel: string) => {
    switch (channel) {
      case "individual":
        return "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400";
      case "promotional":
        return "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400";
      case "newsletter":
        return "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400";
      case "transactional":
        return "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400";
      default:
        return "bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400";
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" type="button">
            <FileText className="w-4 h-4 mr-2" />
            Use Template
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="tasky-dialog !w-[94vw] max-w-4xl h-[min(90dvh,760px)] !p-0 flex flex-col overflow-hidden">
        <div className="px-5 pt-5 sm:px-6">
          <DialogHeader>
            <DialogTitle>Select Email Template</DialogTitle>
            <DialogDescription>
              Applying a template replaces the subject and message.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="px-4 sm:px-6 flex-1 overflow-hidden flex flex-col gap-4">
          {/* Search */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                aria-label="Search templates"
                placeholder="Search templates..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setSelectedTemplate(null);
                }}
                className="pl-10 rounded-xl"
              />
            </div>
          </div>

          {/* Templates List */}
          <div className="grid grid-cols-1 grid-rows-2 md:grid-cols-2 md:grid-rows-1 gap-4 min-h-0 flex-1">
            {/* Template List */}
            <div className="flex flex-col min-h-0 border rounded-xl overflow-hidden">
              <div className="px-3 py-2 border-b bg-muted">
                <Label className="text-sm font-medium">Available Templates</Label>
              </div>
              <ScrollArea className="flex-1">
                {isLoading ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                  </div>
                ) : isError ? (
                  <div className="p-4 text-center text-sm" role="alert">
                    <p>Couldn’t load templates.</p>
                    <Button type="button" variant="link" onClick={() => refetch()}>Try again</Button>
                  </div>
                ) : templates.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-gray-500 p-4">
                    <FileText className="w-12 h-12 mb-2 opacity-50" />
                    <p className="text-sm">No templates found</p>
                  </div>
                ) : (
                  <div className="p-2 space-y-2">
                    {templates.map((template: Template) => (
                      <button
                        key={template.id}
                        type="button"
                        aria-pressed={selectedTemplate?.id === template.id}
                        onClick={() => setSelectedTemplate(template)}
                        className={`w-full text-left p-3 rounded-lg border transition-colors ${selectedTemplate?.id === template.id
                            ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20"
                            : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-800"
                          }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-medium text-sm truncate">{template.name}</h4>
                              {template.isFavorite && (
                                <Star className="w-3 h-3 fill-yellow-400 text-yellow-400 flex-shrink-0" />
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1 mb-1">
                              <Badge className={`text-xs ${getChannelBadgeColor(template.channel)}`}>
                                {template.channel}
                              </Badge>
                              <Badge variant="outline" className="text-xs">
                                {template.category.replace("_", " ")}
                              </Badge>
                            </div>
                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                              {template.subjectLine}
                            </p>
                          </div>
                          <div className="text-xs text-gray-400 flex-shrink-0">
                            {template.usageCount}×
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </div>

            {/* Preview */}
            <div className="flex flex-col min-h-0 border rounded-xl overflow-hidden">
              <div className="px-3 py-2 border-b bg-muted">
                <Label className="text-sm font-medium">Preview</Label>
              </div>
              <ScrollArea key={selectedTemplate?.id} className="flex-1">
                {selectedTemplate ? (
                  <div className="p-4 space-y-3">
                    <div className="border-b pb-3">
                      <p className="text-xs text-muted-foreground">{selectedTemplate.name}</p>
                      <p className="font-bold mt-1">{selectedTemplate.subjectLine}</p>
                    </div>
                    <div
                      className="prose prose-sm dark:prose-invert max-w-none"
                      dangerouslySetInnerHTML={{ __html: sanitizeHtmlForPreview(selectedTemplate.body) }}
                    />
                    {selectedTemplate.preview && (
                      <div>
                        <Label className="text-xs text-muted-foreground">Preview Text</Label>
                        <p className="text-sm text-muted-foreground mt-1">{selectedTemplate.preview}</p>
                      </div>
                    )}
                    {selectedTemplate.tags && selectedTemplate.tags.length > 0 && (
                      <div>
                        <Label className="text-xs text-gray-500 dark:text-gray-400">Tags</Label>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {selectedTemplate.tags.map((tag) => (
                            <Badge key={tag} variant="secondary" className="text-xs">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-full text-gray-500">
                    <div className="text-center p-4">
                      <FileText className="w-12 h-12 mx-auto mb-2 opacity-50" />
                      <p className="text-sm">Select a template to preview</p>
                    </div>
                  </div>
                )}
              </ScrollArea>
            </div>
          </div>

        </div>

        <div className="px-4 sm:px-6 py-4 border-t flex items-center justify-end gap-2">
          <Button variant="outline" onClick={() => handleOpenChange(false)} type="button">
            Cancel
          </Button>
          <Button
            className="bg-foreground text-background hover:bg-foreground hover:opacity-90 dark:bg-foreground dark:hover:bg-foreground"
            onClick={handleUseTemplate}
            disabled={!selectedTemplate}
            type="button"
          >
            Use This Template
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

