import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertTriangle,
  Asterisk,
  BookOpen,
  Calendar,
  Hash,
  History,
  Link as LinkIcon,
  List,
  Pencil,
  Plus,
  Search,
  Settings2,
  ToggleLeft,
  Trash2,
  Type,
  X,
} from "lucide-react";
import { DialogHead, ListSkeleton, PanelState, PanelSummary } from "./management-panel-parts";
import "./shops.css";

interface CustomField {
  id: string;
  name: string;
  label: string;
  fieldType: string;
  mask: string | null;
  options: string[];
  placeholder: string | null;
  isRequired: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

type Need = "all" | "required" | "optional";
type Sort = "profile" | "name" | "newest";

const inNeed = (field: CustomField, need: Need) => need === "all" || field.isRequired === (need === "required");

const FIELD_TYPE_KEYS = [
  { value: "text", key: "text", icon: Type },
  { value: "number", key: "number", icon: Hash },
  { value: "date", key: "date", icon: Calendar },
  { value: "select", key: "select", icon: List },
  { value: "url", key: "url", icon: LinkIcon },
  { value: "boolean", key: "boolean", icon: ToggleLeft },
];

// Mask (format) option keys per field type
const MASK_KEYS: Record<string, string[]> = {
  text: ["single_line", "multi_line"],
  number: ["plain", "phone_with_area", "phone_no_area", "currency", "percentage"],
  date: ["date_only", "date_time", "time_only"],
};

function getDefaultMask(fieldType: string): string | null {
  const masks = MASK_KEYS[fieldType];
  return masks ? masks[0] : null;
}

function getFieldTypeIcon(fieldType: string) {
  return FIELD_TYPE_KEYS.find((f) => f.value === fieldType)?.icon || Type;
}

function TypeIcon({ type, size = 18 }: { type: string; size?: number }) {
  const Icon = getFieldTypeIcon(type);
  return (
    <span className="mf-type" data-type={type} aria-hidden>
      <Icon size={size} />
    </span>
  );
}

export default function ManagementCustomFields() {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [searchTerm, setSearchTerm] = useState("");
  const [needFilter, setNeedFilter] = useState<Need>("all");
  const [sort, setSort] = useState<Sort>("profile");
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedField, setSelectedField] = useState<CustomField | null>(null);

  const [formName, setFormName] = useState("");
  const [formLabel, setFormLabel] = useState("");
  const [formType, setFormType] = useState("text");
  const [formMask, setFormMask] = useState<string | null>(null);
  const [formPlaceholder, setFormPlaceholder] = useState("");
  const [formRequired, setFormRequired] = useState(false);
  const [formOptions, setFormOptions] = useState<string[]>([]);
  const [newOption, setNewOption] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["/api/contact-custom-fields"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/contact-custom-fields");
      return res.json();
    },
  });

  const fields: CustomField[] = useMemo(() => data?.fields || [], [data]);
  const query = searchTerm.trim().toLowerCase();
  const matching = useMemo(
    () => fields.filter((f) => f.label.toLowerCase().includes(query) || f.name.toLowerCase().includes(query)),
    [fields, query],
  );

  const required = fields.filter((f) => f.isRequired).length;
  // The filter only shows while there is something to tell apart
  const canFilter = required > 0 && required < fields.length;
  const need = canFilter ? needFilter : "all";

  const visibleFields = useMemo(() => {
    const shown = matching.filter((f) => inNeed(f, need));
    // The server lists fields in the order contact forms show them
    if (sort === "profile") return shown;
    const byLabel = (a: CustomField, b: CustomField) => a.label.localeCompare(b.label, i18n.language);
    return shown.sort((a, b) =>
      sort === "newest" ? (b.createdAt ?? "").localeCompare(a.createdAt ?? "") || byLabel(a, b) : byLabel(a, b),
    );
  }, [matching, need, sort, i18n.language]);

  const onError = (err: unknown) =>
    toast({
      title: t("management.customFields.toasts.error"),
      description: err instanceof Error ? err.message : undefined,
      variant: "destructive",
    });

  const send = async (method: string, url: string, body: unknown, fallback: string) => {
    const res = await apiRequest(method, url, body);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || fallback);
    }
    return res.json();
  };

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      send("POST", "/api/contact-custom-fields", payload, "Failed to create field"),
    onSuccess: () => {
      toast({
        title: t("management.customFields.toasts.created"),
        description: t("management.customFields.toasts.createdDesc"),
      });
      qc.invalidateQueries({ queryKey: ["/api/contact-custom-fields"] });
      resetForm();
      setCreateOpen(false);
    },
    onError,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      send("PUT", `/api/contact-custom-fields/${id}`, payload, "Failed to update field"),
    onSuccess: () => {
      toast({ title: t("management.customFields.toasts.updated") });
      qc.invalidateQueries({ queryKey: ["/api/contact-custom-fields"] });
      resetForm();
      setEditOpen(false);
    },
    onError,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => send("DELETE", `/api/contact-custom-fields/${id}`, undefined, "Failed to delete field"),
    onSuccess: () => {
      toast({
        title: t("management.customFields.toasts.deleted"),
        description: t("management.customFields.toasts.deletedDesc"),
      });
      qc.invalidateQueries({ queryKey: ["/api/contact-custom-fields"] });
      setDeleteOpen(false);
      setSelectedField(null);
    },
    onError,
  });

  const resetForm = () => {
    setFormName("");
    setFormLabel("");
    setFormType("text");
    setFormMask(null);
    setFormPlaceholder("");
    setFormRequired(false);
    setFormOptions([]);
    setNewOption("");
  };

  const openCreate = () => {
    resetForm();
    setCreateOpen(true);
  };

  const openEdit = (field: CustomField) => {
    setSelectedField(field);
    setFormName(field.name);
    setFormLabel(field.label);
    setFormType(field.fieldType);
    setFormMask(field.mask || getDefaultMask(field.fieldType));
    setFormPlaceholder(field.placeholder || "");
    setFormRequired(field.isRequired);
    setFormOptions(field.options || []);
    setNewOption("");
    setEditOpen(true);
  };

  const openDelete = (field: CustomField) => {
    setSelectedField(field);
    setDeleteOpen(true);
  };

  const payload = () => ({
    name: formName.trim(),
    label: formLabel.trim(),
    fieldType: formType,
    mask: MASK_KEYS[formType] ? formMask || getDefaultMask(formType) : null,
    options: formType === "select" ? formOptions : undefined,
    // null, not undefined: JSON drops undefined, and the server then keeps the old text
    placeholder: formPlaceholder.trim() || null,
    isRequired: formRequired,
  });

  const handleCreate = () => {
    if (!formName.trim() || !formLabel.trim()) return;
    createMutation.mutate({ ...payload(), sortOrder: fields.length });
  };

  const handleUpdate = () => {
    if (!selectedField || !formName.trim() || !formLabel.trim()) return;
    updateMutation.mutate({ id: selectedField.id, payload: payload() });
  };

  const addOption = () => {
    const val = newOption.trim();
    if (val && !formOptions.includes(val)) {
      setFormOptions([...formOptions, val]);
      setNewOption("");
    }
  };

  const removeOption = (opt: string) => setFormOptions(formOptions.filter((o) => o !== opt));

  // Auto-generate the internal name from the label while creating.
  const handleLabelChange = (value: string, isCreate: boolean) => {
    setFormLabel(value);
    if (isCreate) {
      setFormName(value.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""));
    }
  };

  const formIncomplete = !formName.trim() || !formLabel.trim() || (formType === "select" && formOptions.length === 0);

  const fieldForm = (isCreate: boolean, pending: boolean, onCancel: () => void, onSubmit: () => void) => (
    <form
      className="mp-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!formIncomplete && !pending) onSubmit();
      }}
    >
      <div className="mp-field">
        <label htmlFor="cf-label">{t("management.customFields.form.displayLabel")} *</label>
        <input
          id="cf-label"
          className="mp-input"
          placeholder={t("management.customFields.form.displayLabelPlaceholder")}
          value={formLabel}
          onChange={(e) => handleLabelChange(e.target.value, isCreate)}
          autoFocus
        />
      </div>

      <div className="mp-field">
        <label htmlFor="cf-name">{t("management.customFields.form.fieldName")} *</label>
        <input
          id="cf-name"
          className="mp-input mp-mono"
          placeholder={t("management.customFields.form.fieldNamePlaceholder")}
          value={formName}
          onChange={(e) => setFormName(e.target.value)}
          aria-describedby="cf-name-hint"
        />
        <small id="cf-name-hint">{t("management.customFields.form.fieldNameHint")}</small>
      </div>

      <div className="mp-field">
        <span id="cf-type">{t("management.customFields.form.fieldType")}</span>
        <div className="mp-choices" role="group" aria-labelledby="cf-type">
          {FIELD_TYPE_KEYS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              aria-pressed={formType === opt.value}
              onClick={() => {
                setFormType(opt.value);
                setFormMask(getDefaultMask(opt.value));
              }}
            >
              <TypeIcon type={opt.value} size={15} />
              {t(`management.customFields.fieldTypes.${opt.key}`)}
              <small>{t(`management.customFields.fieldTypes.${opt.key}Desc`)}</small>
            </button>
          ))}
        </div>
      </div>

      {MASK_KEYS[formType] && (
        <div className="mp-field">
          <label htmlFor="cf-format">{t("management.customFields.form.format")}</label>
          <Select value={formMask || getDefaultMask(formType) || ""} onValueChange={setFormMask}>
            <SelectTrigger id="cf-format">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="ct-pop">
              {MASK_KEYS[formType].map((maskKey) => (
                <SelectItem key={maskKey} value={maskKey}>
                  {t(`management.customFields.masks.${maskKey}`)}
                  <span className="text-xs text-muted-foreground ml-2">
                    {t(`management.customFields.masks.${maskKey}Desc`)}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {formType === "select" && (
        <div className="mp-field">
          <label htmlFor="cf-option">{t("management.customFields.form.dropdownOptions")}</label>
          <div className="mp-option-row">
            <input
              id="cf-option"
              className="mp-input"
              placeholder={t("management.customFields.form.addOptionPlaceholder")}
              value={newOption}
              onChange={(e) => setNewOption(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addOption();
                }
              }}
            />
            <button
              type="button"
              className="mp-btn mp-square"
              onClick={addOption}
              aria-label={t("management.customFields.form.addOption", "Add option")}
            >
              <Plus size={16} />
            </button>
          </div>
          {formOptions.length > 0 ? (
            <ul className="mp-options">
              {formOptions.map((opt) => (
                <li key={opt}>
                  {opt}
                  <button type="button" onClick={() => removeOption(opt)} aria-label={`Remove ${opt}`}>
                    <X size={13} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <small>{t("management.customFields.form.addOptionHint")}</small>
          )}
        </div>
      )}

      <div className="mp-field">
        <label htmlFor="cf-placeholder">{t("management.customFields.form.placeholderText")}</label>
        <input
          id="cf-placeholder"
          className="mp-input"
          placeholder={t("management.customFields.form.placeholderTextPlaceholder")}
          value={formPlaceholder}
          onChange={(e) => setFormPlaceholder(e.target.value)}
        />
      </div>

      <label className="mp-switch-row" htmlFor="field-required">
        <div>
          <strong>{t("management.customFields.form.requiredField")}</strong>
          <small>{t("management.customFields.form.requiredHint", "Contacts can't be saved without a value")}</small>
        </div>
        <Switch id="field-required" checked={formRequired} onCheckedChange={setFormRequired} />
      </label>

      <div className="mp-dialog-foot">
        <button type="button" className="mp-btn" onClick={onCancel}>
          {t("management.customFields.cancel")}
        </button>
        <button type="submit" className="mp-btn mp-primary" disabled={formIncomplete || pending}>
          {isCreate
            ? pending
              ? t("management.customFields.createDialog.creating")
              : t("management.customFields.createDialog.create")
            : pending
              ? t("management.customFields.editDialog.saving")
              : t("management.customFields.editDialog.save")}
        </button>
      </div>
    </form>
  );

  if (error instanceof Error && error.message?.startsWith("403:")) {
    return (
      <div className="mp-tab">
        <PanelState
          icon={AlertTriangle}
          tone="warn"
          title={t("common.permissionDenied", "Permission Denied")}
          description={t(
            "common.permissionDeniedDescription",
            "You do not have permission to view this section. Contact your administrator to request access.",
          )}
        />
      </div>
    );
  }

  if (isLoading) return <ListSkeleton />;

  const dropdowns = fields.filter((f) => f.fieldType === "select").length;
  const lastChanged = fields.reduce<CustomField | null>(
    (latest, field) => ((field.updatedAt ?? "") > (latest?.updatedAt ?? "") ? field : latest),
    null,
  );
  const summary = [
    {
      icon: Settings2,
      title: t("management.customFields.stats.total", "Custom fields"),
      value: fields.length.toLocaleString(i18n.language),
      detail: t("management.customFields.stats.totalDetail", "On every contact profile"),
    },
    {
      icon: Asterisk,
      title: t("management.customFields.stats.required", "Required"),
      value: required.toLocaleString(i18n.language),
      detail: t("management.customFields.stats.requiredDetail", "Must be filled in"),
    },
    {
      icon: List,
      title: t("management.customFields.stats.dropdowns", "Dropdowns"),
      value: dropdowns.toLocaleString(i18n.language),
      detail: t("management.customFields.stats.dropdownsDetail", "Fields with fixed options"),
    },
    {
      icon: History,
      title: t("management.customFields.stats.lastChanged", "Last changed"),
      value: lastChanged ? (
        <span className="mt-top" title={lastChanged.label}>
          {lastChanged.label}
        </span>
      ) : (
        "—"
      ),
      detail: lastChanged
        ? new Date(lastChanged.updatedAt).toLocaleDateString(i18n.language, { dateStyle: "medium" })
        : "—",
    },
  ];

  const needLabels: Record<Need, string> = {
    all: t("management.customFields.filters.all", "All"),
    required: t("management.customFields.required"),
    optional: t("management.customFields.optional", "Optional"),
  };
  const addButton = (label: string) => (
    <button type="button" className="nl-btn nl-primary" onClick={openCreate}>
      <Plus size={16} />
      {label}
    </button>
  );

  return (
    <div className="mp-tab">
      {fields.length > 0 && <PanelSummary items={summary} />}

      <section className="mt-section" aria-labelledby="mf-title">
        <h2 id="mf-title" className="sr-only">
          {t("management.customFields.title")}
        </h2>

        {fields.length === 0 ? (
          <PanelState
            icon={Settings2}
            title={t("management.customFields.noFieldsTitle")}
            description={t("management.customFields.noFieldsDescription")}
          >
            {addButton(t("management.customFields.createFirstField"))}
          </PanelState>
        ) : (
          <>
            <div className="mt-toolbar">
              {canFilter && (
                <div
                  className="ms-filter"
                  role="group"
                  aria-label={t("management.customFields.filters.label", "Filter by required")}
                >
                  {(["all", "required", "optional"] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={need === value}
                      onClick={() => setNeedFilter(value)}
                    >
                      {needLabels[value]}
                      <span>{matching.filter((f) => inNeed(f, value)).length.toLocaleString(i18n.language)}</span>
                    </button>
                  ))}
                </div>
              )}
              <label className="mp-search">
                <Search size={16} />
                <input
                  type="search"
                  placeholder={t("management.customFields.searchPlaceholder")}
                  aria-label={t("management.customFields.searchPlaceholder")}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </label>
              <Select value={sort} onValueChange={(value) => setSort(value as Sort)}>
                <SelectTrigger className="mt-sort" aria-label={t("management.customFields.sort.label", "Sort fields")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="ct-pop">
                  <SelectItem value="profile">{t("management.customFields.sort.profile", "Form order")}</SelectItem>
                  <SelectItem value="name">{t("management.customFields.sort.name", "Name A–Z")}</SelectItem>
                  <SelectItem value="newest">{t("management.customFields.sort.newest", "Newest first")}</SelectItem>
                </SelectContent>
              </Select>
              {addButton(t("management.customFields.addField"))}
            </div>

            {visibleFields.length === 0 ? (
              <PanelState
                icon={Search}
                tone="plain"
                title={t("management.customFields.noSearchResults")}
                description={t("management.customFields.noSearchResultsHint")}
              >
                <button
                  type="button"
                  className="nl-btn"
                  onClick={() => {
                    setSearchTerm("");
                    setNeedFilter("all");
                  }}
                >
                  {t("management.customFields.filters.clear", "Show all fields")}
                </button>
              </PanelState>
            ) : (
              <div className="mt-list mf-list">
                <div className="mt-row mt-labels" aria-hidden>
                  <span>{t("management.customFields.columns.field", "Field")}</span>
                  <span>{t("management.customFields.columns.type", "Type")}</span>
                  <span>{t("management.customFields.columns.details", "Options and placeholder")}</span>
                  <span>{t("management.customFields.columns.need", "Required")}</span>
                </div>
                <ul aria-labelledby="mf-title">
                  {visibleFields.map((field) => {
                    const maskLabel = field.mask
                      ? t(`management.customFields.masks.${field.mask}`, { defaultValue: "" })
                      : null;
                    const options = field.fieldType === "select" ? field.options.join(", ") : "";
                    return (
                      <li key={field.id} className="mt-row">
                        <div className="mf-field">
                          <TypeIcon type={field.fieldType} />
                          <div>
                            <h3>{field.label}</h3>
                            <code title={field.name}>{field.name}</code>
                          </div>
                        </div>
                        <p className="mf-kind">
                          {t(`management.customFields.fieldTypes.${field.fieldType}`, {
                            defaultValue: field.fieldType,
                          })}
                          {maskLabel && <small>{maskLabel}</small>}
                          {options && (
                            <small>
                              {field.options.length.toLocaleString(i18n.language)}{" "}
                              {field.options.length !== 1
                                ? t("management.customFields.options")
                                : t("management.customFields.option")}
                            </small>
                          )}
                        </p>
                        <div className="mf-details">
                          {options && (
                            <p className="mt-desc" title={options}>
                              {options}
                            </p>
                          )}
                          {field.placeholder && (
                            <p className="mt-desc" title={field.placeholder}>
                              {t("management.customFields.placeholder")}: “{field.placeholder}”
                            </p>
                          )}
                        </div>
                        <p className="mf-need">
                          <span data-required={field.isRequired}>
                            {needLabels[field.isRequired ? "required" : "optional"]}
                          </span>
                        </p>
                        <div className="mt-actions">
                          <button
                            type="button"
                            className="mp-icon-btn"
                            onClick={() => openEdit(field)}
                            title={t("management.customFields.editDialog.title")}
                            aria-label={`${t("management.customFields.editDialog.title")}: ${field.label}`}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="mp-icon-btn"
                            data-tone="danger"
                            onClick={() => openDelete(field)}
                            title={t("management.customFields.deleteDialog.title")}
                            aria-label={`${t("management.customFields.deleteDialog.title")}: ${field.label}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </>
        )}
      </section>

      <section className="mp-help mt-help" aria-labelledby="mf-help">
        <h2 id="mf-help">
          <span className="mp-help-icon">
            <BookOpen size={18} />
          </span>
          {t("management.customFields.help.title", "About custom fields")}
        </h2>
        <p>
          {t(
            "management.customFields.help.intro",
            "Custom fields add your own details to every contact, next to name, email and birthday.",
          )}
        </p>
        <ul className="mf-types" aria-label={t("management.customFields.help.typesTitle", "Field types")}>
          {FIELD_TYPE_KEYS.map((opt) => (
            <li key={opt.value}>
              <TypeIcon type={opt.value} size={15} />
              <div>
                <strong>{t(`management.customFields.fieldTypes.${opt.key}`)}</strong>
                <small>{t(`management.customFields.fieldTypes.${opt.key}Desc`)}</small>
              </div>
            </li>
          ))}
        </ul>
        <p>
          {t(
            "management.customFields.help.tips",
            "Changing a field updates it for all contacts. Deleting a field also deletes every value stored in it.",
          )}
        </p>
      </section>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="mp-dialog">
          <DialogHead
            icon={Plus}
            title={t("management.customFields.createDialog.title")}
            description={t("management.customFields.createDialog.description")}
          />
          {fieldForm(true, createMutation.isPending, () => setCreateOpen(false), handleCreate)}
        </DialogContent>
      </Dialog>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="mp-dialog">
          <DialogHead
            icon={Pencil}
            tone="edit"
            title={t("management.customFields.editDialog.title")}
            description={t("management.customFields.editDialog.description")}
          />
          {fieldForm(false, updateMutation.isPending, () => setEditOpen(false), handleUpdate)}
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="mp-dialog">
          <DialogHead
            icon={AlertTriangle}
            tone="danger"
            title={t("management.customFields.deleteDialog.title")}
            description={t(
              "management.customFields.deleteDialog.confirm",
              'Are you sure you want to delete the field "{{fieldLabel}}"? This will permanently remove all values stored for this field across all contacts. This action cannot be undone.',
              { fieldLabel: selectedField?.label || "" },
            )}
          />
          {selectedField && (
            <div className="mp-preview">
              <TypeIcon type={selectedField.fieldType} size={15} />
              <strong>{selectedField.label}</strong>
              <small>
                <code>{selectedField.name}</code>
              </small>
            </div>
          )}
          <div className="mp-dialog-foot">
            <button type="button" className="mp-btn" onClick={() => setDeleteOpen(false)}>
              {t("management.customFields.cancel")}
            </button>
            <button
              type="button"
              className="mp-btn mp-danger"
              onClick={() => selectedField && deleteMutation.mutate(selectedField.id)}
              disabled={deleteMutation.isPending}
            >
              <Trash2 size={16} />
              {deleteMutation.isPending
                ? t("management.customFields.deleteDialog.deleting")
                : t("management.customFields.deleteDialog.delete")}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
