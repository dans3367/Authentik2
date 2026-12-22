import type { ReactNode } from "react";
import { FormElement } from "@/types/form-builder";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Pencil, Trash2 } from "lucide-react";
import { Label } from "@/components/ui/label";
import { RateScale } from "@/components/ui/rate-scale";
import { BooleanSwitch } from "@/components/ui/boolean-switch";
import { NumberInput } from "@/components/ui/number-input";
import { FullName } from "@/components/ui/full-name";
import { DropInsertionIndicator } from './drop-insertion-indicator';
import { useTranslation as useLabelTranslation } from '@/hooks/use-translation';
import { useTranslation as useI18n } from 'react-i18next';

interface FormElementRendererProps {
  element: FormElement;
  isSelected: boolean;
  onSelect: (id: string | null) => void;
  onRemove?: (id: string) => void;
  onUpdate?: (id: string, updates: Partial<FormElement>) => void;
  previewMode: boolean;
  isDragging?: boolean;
  showDropIndicators?: boolean;
  elementIndex?: number;
  dragHandle?: ReactNode;
}

export function FormElementRenderer({
  element,
  isSelected,
  onSelect,
  onRemove,
  previewMode,
  isDragging = false,
  showDropIndicators = false,
  elementIndex = 0,
  dragHandle,
}: FormElementRendererProps) {
  const { getLabel } = useLabelTranslation();
  const { t } = useI18n();
  const translatedLabel = getLabel({ label: element.label, labelTranslations: element.labelTranslations || {} });

  const handleClick = (e: React.MouseEvent) => {
    if (previewMode) return;
    e.stopPropagation();
    onSelect(element.id);
  };

  const renderFormControl = () => {
    switch (element.type) {
      case "text-input":
        return (
          <Input
            type="text"
            placeholder={element.placeholder}
            required={element.required}
            disabled={element.disabled || isDragging}
            readOnly={element.readonly}
            name={element.name}
            className="focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            tabIndex={isDragging ? -1 : undefined}
          />
        );

      case "email-input":
        return (
          <Input
            type="email"
            placeholder={element.placeholder}
            required={element.required}
            disabled={element.disabled || isDragging}
            readOnly={element.readonly}
            name={element.name}
            className="focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            tabIndex={isDragging ? -1 : undefined}
          />
        );

      case "number-input":
        return (
          <NumberInput
            variant={element.numberVariant || "number"}
            placeholder={element.placeholder}
            required={element.required}
            disabled={element.disabled || isDragging}
            readOnly={element.readonly}
            name={element.name}
            min={element.validation?.min}
            max={element.validation?.max}
            className="focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            tabIndex={isDragging ? -1 : undefined}
          />
        );

      case "textarea":
        return (
          <Textarea
            placeholder={element.placeholder}
            required={element.required}
            disabled={element.disabled || isDragging}
            readOnly={element.readonly}
            name={element.name}
            className="focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            rows={4}
            tabIndex={isDragging ? -1 : undefined}
          />
        );

      case "select":
        return (
          <Select
            name={element.name}
            required={element.required}
            disabled={element.disabled || isDragging}
          >
            <SelectTrigger
              className="focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              tabIndex={isDragging ? -1 : undefined}
            >
              <SelectValue
                placeholder={element.placeholder || "Choose an option"}
              />
            </SelectTrigger>
            <SelectContent>
              {element.options?.map((option, index) => (
                <SelectItem
                  key={index}
                  value={option.toLowerCase().replace(/\s+/g, "-")}
                >
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );

      case "checkbox":
        return (
          <div className="space-y-2">
            {element.options?.map((option, index) => (
              <div key={index} className="flex items-center space-x-2">
                <Checkbox
                  id={`${element.id}-${index}`}
                  name={element.name}
                  value={option.toLowerCase().replace(/\s+/g, "-")}
                  disabled={element.disabled || isDragging}
                  tabIndex={isDragging ? -1 : undefined}
                />
                <Label htmlFor={`${element.id}-${index}`} className="text-sm">
                  {option}
                </Label>
              </div>
            ))}
          </div>
        );

      case "radio":
        return (
          <RadioGroup name={element.name} disabled={element.disabled}>
            {element.options?.map((option, index) => (
              <div key={index} className="flex items-center space-x-2">
                <RadioGroupItem
                  value={option.toLowerCase().replace(/\s+/g, "-")}
                  id={`${element.id}-${index}`}
                />
                <Label htmlFor={`${element.id}-${index}`} className="text-sm">
                  {option}
                </Label>
              </div>
            ))}
          </RadioGroup>
        );



      case "image":
        return (
          <div className="w-full">
            <div className="relative w-full aspect-square bg-gradient-to-br from-slate-100 to-slate-200 dark:from-neutral-800 dark:to-neutral-700 rounded-lg overflow-hidden">
              {element.src ? (
                <img
                  src={element.src}
                  alt={element.alt || element.label}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    // Fallback to placeholder if image fails to load
                    const target = e.target as HTMLImageElement;
                    target.style.display = "none";
                    target.nextElementSibling?.classList.remove("hidden");
                  }}
                />
              ) : null}
              <div
                className={`absolute inset-0 flex flex-col items-center justify-center text-slate-500 dark:text-neutral-400 ${element.src ? "hidden" : ""}`}
              >
                <svg
                  className="w-16 h-16 mb-3 text-slate-400 dark:text-neutral-500"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-4.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z"
                  />
                </svg>
                <p className="text-sm font-medium">Image Placeholder</p>
                <p className="text-xs text-slate-400 dark:text-neutral-500 mt-1">
                  Click to configure image source
                </p>
              </div>
            </div>
          </div>
        );

      case "rate-scale":
        return (
          <RateScale
            min={element.validation?.min || 1}
            max={element.validation?.max || 10}
            disabled={element.disabled || isDragging}
            className="justify-center"
            variant={element.rateVariant || 'numbers'}
          />
        );

      case "boolean-switch":
        return (
          <BooleanSwitch
            disabled={element.disabled || isDragging}
            className="justify-center"
          />
        );

      case "datetime-picker":
        return (
          <Input
            type={(!element.dateTimeVariant || element.dateTimeVariant === 'date-only') ? 'date' : element.dateTimeVariant === 'time-only' ? 'time' : 'datetime-local'}
            placeholder={element.placeholder}
            required={element.required}
            disabled={element.disabled || isDragging}
            name={element.name}
            className="focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            tabIndex={isDragging ? -1 : undefined}
          />
        );

      case "full-name":
        return (
          <FullName
            name={element.name}
            required={element.required}
            disabled={element.disabled || isDragging}
            readonly={element.readonly}
            firstNamePlaceholder={t('auth.firstName', 'First Name')}
            lastNamePlaceholder={t('auth.lastName', 'Last Name')}
            size={element.styling?.size || 'medium'}
          />
        );

      case "label":
        const labelSizeClasses = {
          'h1': 'text-3xl font-bold',
          'h2': 'text-2xl font-bold',
          'h3': 'text-xl font-semibold',
          'h4': 'text-lg font-semibold',
          'body': 'text-base',
          'small': 'text-sm',
        };
        const sizeClass = labelSizeClasses[element.labelSize || 'body'];
        const textColor = element.labelTextColor || 'inherit';
        const subtextColor = element.labelSubtextColor || 'inherit';
        
        return (
          <div className="w-full">
            <div 
              className={sizeClass}
              style={{ color: textColor }}
            >
              {translatedLabel}
            </div>
            {element.labelSubtext && (
              <div 
                className="mt-1 text-sm"
                style={{ color: subtextColor }}
              >
                {element.labelSubtext}
              </div>
            )}
          </div>
        );

      default:
        return <div>Unknown element type</div>;
    }
  };

  return (
    <>
      {/* Top drop insertion indicator - Desktop only */}
      {showDropIndicators && !previewMode && (
        <DropInsertionIndicator
          id={`insert-top-${element.id}`}
          position="top"
          elementId={element.id}
          isVisible={true}
        />
      )}
      
      <div className={previewMode ? 'space-y-3' : 'fw-field'} data-selected={isSelected} onClick={handleClick}>
        {!previewMode && (
          <div className="fw-field-tools">
            {dragHandle}
            <button type="button" aria-label={`Edit ${translatedLabel}`} onClick={handleClick}>
              <Pencil size={15} />
            </button>
            {onRemove && (
              <button type="button" aria-label={`Delete ${translatedLabel}`} onClick={e => {
                e.stopPropagation();
                onRemove(element.id);
              }}>
                <Trash2 size={15} />
              </button>
            )}
          </div>
        )}

        {/* While arranging, the controls are only a picture of the field: clicks select it. */}
        <div inert={!previewMode}>
          {element.type !== 'label' && (
            <Label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
              {translatedLabel}
              {element.required && <span className="text-red-500 ml-1">*</span>}
            </Label>
          )}

          {renderFormControl()}

          {element.type !== 'label' && element.helpText && (
            <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              {element.helpText}
            </div>
          )}
        </div>
      </div>
      
      {/* Bottom drop insertion indicator - Desktop only */}
      {showDropIndicators && !previewMode && (
        <DropInsertionIndicator
          id={`insert-bottom-${element.id}`}
          position="bottom"
          elementId={element.id}
          isVisible={true}
        />
      )}
    </>
  );
}
