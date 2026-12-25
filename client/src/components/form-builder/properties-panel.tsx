import { FormElement, ValidationRules, ElementStyling } from '@/types/form-builder';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { LanguageSelector } from '@/components/ui/language-selector';
import { Fragment, useState } from 'react';
import { Listbox, Transition } from '@headlessui/react';
// Swapped from @heroicons/react to lucide-react so the build only ships
// one icon set. Mapping: ChevronUpDownIcon → ChevronsUpDown, CheckIcon → Check.
import { X, Plus, Star, Columns2, RectangleHorizontal, ChevronDown, ChevronsUpDown as ChevronUpDownIcon, Check as CheckIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { validateFieldName, normalizeFieldName } from '@/hooks/use-form-builder';

interface PropertiesPanelProps {
  selectedElement: FormElement;
  /** Omit for content that always takes the whole row. */
  width?: 'full' | 'half';
  compactMode?: boolean;
  onUpdateElement: (id: string, updates: Partial<FormElement>) => void;
  onDeselectElement: () => void;
}

export function PropertiesPanel({
  selectedElement,
  width,
  compactMode,
  onUpdateElement,
  onDeselectElement,
}: PropertiesPanelProps) {
  const { t } = useTranslation();
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const handleUpdate = (field: keyof FormElement, value: any) => {
    onUpdateElement(selectedElement.id, { [field]: value });
  };

  const handleValidationUpdate = (field: keyof ValidationRules, value: any) => {
    const validation = { ...selectedElement.validation, [field]: value };
    onUpdateElement(selectedElement.id, { validation });
  };

  const handleRateScaleValidationUpdate = (field: keyof ValidationRules, value: any) => {
    // Clamp values to 1-10 range for rate scale
    const clampedValue = Math.max(1, Math.min(10, parseInt(value) || 1));
    const validation = { ...selectedElement.validation, [field]: clampedValue };
    onUpdateElement(selectedElement.id, { validation });
  };

  const handleStylingUpdate = (field: keyof ElementStyling, value: any) => {
    const currentStyling = selectedElement.styling || { width: 'full', size: 'medium' };
    const styling = { ...currentStyling, [field]: value };
    onUpdateElement(selectedElement.id, { styling });
  };

  const handleOptionsUpdate = (options: string[]) => {
    onUpdateElement(selectedElement.id, { options });
  };

  return (
    <section className="fw-element">
      <div>
        <div className="fw-heading">
          <h2 className="capitalize">
            {t(`formBuilder.palette.${selectedElement.type}.label`, selectedElement.type.replaceAll('-', ' '))}
          </h2>
          <button type="button" className="fw-close" onClick={onDeselectElement} aria-label="Close properties">
            <X size={17} />
          </button>
        </div>

        {/* Basic Properties */}
        <div className="space-y-4 mb-8">
          <div>
            <Label htmlFor="label" className="text-sm font-medium text-neutral-700 mb-2">
              Label
            </Label>
            <div className="flex gap-2 items-center">
              <Input
                id="label"
                value={selectedElement.label}
                onChange={(e) => handleUpdate('label', e.target.value)}
                className="focus:ring-2 focus:ring-blue-500 flex-1"
              />
              <LanguageSelector
                currentTranslations={selectedElement.labelTranslations || {}}
                onTranslationsUpdate={(translations) => handleUpdate('labelTranslations', translations)}
                originalLabel={selectedElement.label}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="placeholder" className="text-sm font-medium text-neutral-700 mb-2">
              Placeholder
            </Label>
            <Input
              id="placeholder"
              value={selectedElement.placeholder || ''}
              onChange={(e) => handleUpdate('placeholder', e.target.value)}
              className="focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <Label htmlFor="helpText" className="text-sm font-medium text-neutral-700 mb-2">
              Help Text
            </Label>
            <Input
              id="helpText"
              value={selectedElement.helpText || ''}
              onChange={(e) => handleUpdate('helpText', e.target.value)}
              className="focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {width && (
            <div className="fw-width">
              <span id="field-width">{t('formBuilder.fieldWidth.label')}</span>
              <div className="fw-types fw-layout" role="group" aria-labelledby="field-width">
                {([['full', RectangleHorizontal], ['half', Columns2]] as const).map(([value, Icon]) => (
                  <button key={value} type="button" aria-pressed={width === value}
                    onClick={() => {
                      if (value === width) return;
                      // Full is the default, so only compact mode needs an explicit exception.
                      handleUpdate('rowLayout', value === 'full' && !compactMode ? undefined : value);
                    }}>
                    <Icon size={18} aria-hidden />{t(`formBuilder.fieldWidth.${value}`)}
                  </button>
                ))}
              </div>
              <p>{t(compactMode ? 'formBuilder.fieldWidth.compactHint' : 'formBuilder.fieldWidth.hint')}</p>
            </div>
          )}

          {/* Label/Text-specific properties */}
          {selectedElement.type === 'label' && (
            <>
              <div>
                <Label htmlFor="labelSize" className="text-sm font-medium text-neutral-700 mb-2">
                  Text Size
                </Label>
                <Select 
                  value={selectedElement.labelSize || 'body'}
                  onValueChange={(value) => handleUpdate('labelSize', value)}
                >
                  <SelectTrigger className="text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="h1">Heading 1 (Largest)</SelectItem>
                    <SelectItem value="h2">Heading 2</SelectItem>
                    <SelectItem value="h3">Heading 3</SelectItem>
                    <SelectItem value="h4">Heading 4</SelectItem>
                    <SelectItem value="body">Body Text</SelectItem>
                    <SelectItem value="small">Small Text</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="labelSubtext" className="text-sm font-medium text-neutral-700 mb-2">
                  Subtext
                </Label>
                <Textarea
                  id="labelSubtext"
                  value={selectedElement.labelSubtext || ''}
                  onChange={(e) => handleUpdate('labelSubtext', e.target.value)}
                  placeholder="Optional subtext below the main text..."
                  className="focus:ring-2 focus:ring-blue-500"
                  rows={2}
                />
              </div>

              <div>
                <Label htmlFor="labelTextColor" className="text-sm font-medium text-neutral-700 mb-2">
                  Text Color
                </Label>
                <div className="flex gap-2 items-center">
                  <Input
                    id="labelTextColor"
                    type="color"
                    value={selectedElement.labelTextColor || '#000000'}
                    onChange={(e) => handleUpdate('labelTextColor', e.target.value)}
                    className="w-12 h-10 p-1 cursor-pointer"
                  />
                  <Input
                    type="text"
                    value={selectedElement.labelTextColor || '#000000'}
                    onChange={(e) => handleUpdate('labelTextColor', e.target.value)}
                    placeholder="#000000"
                    className="flex-1 focus:ring-2 focus:ring-blue-500"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleUpdate('labelTextColor', undefined)}
                    className="text-xs"
                  >
                    Reset
                  </Button>
                </div>
              </div>

              <div>
                <Label htmlFor="labelSubtextColor" className="text-sm font-medium text-neutral-700 mb-2">
                  Subtext Color
                </Label>
                <div className="flex gap-2 items-center">
                  <Input
                    id="labelSubtextColor"
                    type="color"
                    value={selectedElement.labelSubtextColor || '#6b7280'}
                    onChange={(e) => handleUpdate('labelSubtextColor', e.target.value)}
                    className="w-12 h-10 p-1 cursor-pointer"
                  />
                  <Input
                    type="text"
                    value={selectedElement.labelSubtextColor || '#6b7280'}
                    onChange={(e) => handleUpdate('labelSubtextColor', e.target.value)}
                    placeholder="#6b7280"
                    className="flex-1 focus:ring-2 focus:ring-blue-500"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleUpdate('labelSubtextColor', undefined)}
                    className="text-xs"
                  >
                    Reset
                  </Button>
                </div>
              </div>
            </>
          )}

          {/* Image-specific properties */}
          {selectedElement.type === 'image' && (
            <>
              <div>
                <Label htmlFor="src" className="text-sm font-medium text-neutral-700 mb-2">
                  Image URL
                </Label>
                <Input
                  id="src"
                  value={selectedElement.src || ''}
                  onChange={(e) => handleUpdate('src', e.target.value)}
                  placeholder="https://example.com/image.jpg"
                  className="focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-neutral-500 mt-1">
                  Enter a valid image URL (jpg, png, gif, webp)
                </p>
              </div>

              <div>
                <Label htmlFor="alt" className="text-sm font-medium text-neutral-700 mb-2">
                  Alt Text
                </Label>
                <Input
                  id="alt"
                  value={selectedElement.alt || ''}
                  onChange={(e) => handleUpdate('alt', e.target.value)}
                  placeholder="Describe the image..."
                  className="focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-neutral-500 mt-1">
                  Describe the image for accessibility
                </p>
              </div>
            </>
          )}
        </div>

        {/* Options for select, radio, checkbox */}
        {(selectedElement.type === 'select' || selectedElement.type === 'radio' || selectedElement.type === 'checkbox') && (
          <div className="mb-8">
            <Label className="text-sm font-medium text-neutral-700 mb-2">Options</Label>
            <div className="space-y-2">
              {selectedElement.options?.map((option, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Input
                    value={option}
                    onChange={(e) => {
                      const newOptions = [...(selectedElement.options || [])];
                      newOptions[index] = e.target.value;
                      handleOptionsUpdate(newOptions);
                    }}
                    className="flex-1"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={`Remove ${option}`}
                    onClick={() => {
                      const newOptions = selectedElement.options?.filter((_, i) => i !== index) || [];
                      handleOptionsUpdate(newOptions);
                    }}
                  >
                    <X size={15} />
                  </Button>
                </div>
              ))}
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const newOptions = [...(selectedElement.options || []), `Option ${(selectedElement.options?.length || 0) + 1}`];
                  handleOptionsUpdate(newOptions);
                }}
                className="w-full"
              >
                <Plus size={15} className="mr-1.5" />Add Option
              </Button>
            </div>
          </div>
        )}

        {/* Validation Rules */}
        {selectedElement.type !== 'image' && selectedElement.type !== 'label' && (
          <div className="mb-8">
              <h3 className="text-sm font-medium text-neutral-700 mb-4">Validation Rules</h3>
              <div className="space-y-3">
                <label className="flex items-center">
                  <Checkbox
                    checked={selectedElement.required}
                    onCheckedChange={(checked) => handleUpdate('required', checked)}
                  />
                  <span className="ml-2 text-sm text-neutral-700">Required field</span>
                </label>
                
                {(selectedElement.type === 'text-input' || selectedElement.type === 'textarea') && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs font-medium text-neutral-600 mb-1">Min Length</Label>
                      <Input
                        type="number"
                        value={selectedElement.validation?.minLength || ''}
                        onChange={(e) => handleValidationUpdate('minLength', parseInt(e.target.value) || undefined)}
                        className="text-sm"
                      />
                    </div>
                    <div>
                      <Label className="text-xs font-medium text-neutral-600 mb-1">Max Length</Label>
                      <Input
                        type="number"
                        value={selectedElement.validation?.maxLength || ''}
                        onChange={(e) => handleValidationUpdate('maxLength', parseInt(e.target.value) || undefined)}
                        className="text-sm"
                      />
                    </div>
                  </div>
                )}

                {selectedElement.type === 'number-input' && (
                  <>
                    <div>
                      <Label className="text-xs font-medium text-neutral-600 mb-1">Input Type</Label>
                      <Select 
                        value={selectedElement.numberVariant || 'number'}
                        onValueChange={(value) => handleUpdate('numberVariant', value)}
                      >
                        <SelectTrigger className="text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="number">Number (Default)</SelectItem>
                          <SelectItem value="phone">Phone Number (International)</SelectItem>
                          {selectedElement.numberVariant === 'country-phone' && (
                            <SelectItem value="country-phone">International Phone</SelectItem>
                          )}
                          <SelectItem value="currency">Currency ($)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {selectedElement.numberVariant === 'number' && (
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <Label className="text-xs font-medium text-neutral-600 mb-1">Min Value</Label>
                          <Input
                            type="number"
                            value={selectedElement.validation?.min || ''}
                            onChange={(e) => handleValidationUpdate('min', parseInt(e.target.value) || undefined)}
                            className="text-sm"
                          />
                        </div>
                        <div>
                          <Label className="text-xs font-medium text-neutral-600 mb-1">Max Value</Label>
                          <Input
                            type="number"
                            value={selectedElement.validation?.max || ''}
                            onChange={(e) => handleValidationUpdate('max', parseInt(e.target.value) || undefined)}
                            className="text-sm"
                          />
                        </div>
                      </div>
                    )}
                  </>
                )}

                {selectedElement.type === 'rate-scale' && (
                  <>
                    <div>
                      <Label className="text-xs font-medium text-neutral-600 mb-1">Display Style</Label>
                      <Select 
                        value={selectedElement.rateVariant || 'numbers'}
                        onValueChange={(value) => handleUpdate('rateVariant', value)}
                      >
                        <SelectTrigger className="text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="numbers">Numbers (1, 2, 3...)</SelectItem>
                          <SelectItem value="stars">
                            <span className="inline-flex items-center gap-1.5">
                              Stars <Star size={15} fill="currentColor" aria-hidden="true" />
                            </span>
                          </SelectItem>
                          <SelectItem value="faces">Happy Faces (😢😐😊...)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label className="text-xs font-medium text-neutral-600 mb-1">Min Rating</Label>
                        <Input
                          type="number"
                          value={selectedElement.validation?.min || 1}
                          onChange={(e) => handleRateScaleValidationUpdate('min', parseInt(e.target.value) || 1)}
                          className="text-sm"
                          min="1"
                          max="10"
                        />
                      </div>
                      <div>
                        <Label className="text-xs font-medium text-neutral-600 mb-1">Max Rating</Label>
                        <Input
                          type="number"
                          value={selectedElement.validation?.max || 10}
                          onChange={(e) => handleRateScaleValidationUpdate('max', parseInt(e.target.value) || 10)}
                          className="text-sm"
                          min="1"
                          max="10"
                        />
                      </div>
                    </div>
                  </>
                )}

                {selectedElement.type === 'boolean-switch' && (
                  <div>
                    <Label className="text-xs font-medium text-neutral-600 mb-1">Display Style</Label>
                    <Select 
                      value={selectedElement.booleanVariant || 'yes-no'}
                      onValueChange={(value) => handleUpdate('booleanVariant', value)}
                    >
                      <SelectTrigger className="text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="yes-no">Yes / No</SelectItem>
                        <SelectItem value="true-false">True / False</SelectItem>
                        <SelectItem value="on-off">On / Off</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {selectedElement.type === 'datetime-picker' && (
                  <div>
                    <Label className="text-xs font-medium text-neutral-600 mb-1">Input Type</Label>
                    <Listbox 
                      value={selectedElement.dateTimeVariant || 'date-only'}
                      onChange={(value) => {
                        console.log('DateTime variant changing to:', value);
                        handleUpdate('dateTimeVariant', value);
                      }}
                    >
                      <div className="relative">
                        <Listbox.Button className="relative w-full cursor-default rounded-lg bg-white py-2 pl-3 pr-10 text-left shadow-sm border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm">
                          <span className="block truncate">
                            {selectedElement.dateTimeVariant === 'date-only' || !selectedElement.dateTimeVariant ? '📅 Date Only' :
                             selectedElement.dateTimeVariant === 'time-only' ? '🕐 Time Only' :
                             '📅🕐 Date & Time'}
                          </span>
                          <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2">
                            <ChevronUpDownIcon
                              className="h-4 w-4 text-gray-400"
                              aria-hidden="true"
                            />
                          </span>
                        </Listbox.Button>
                        <Transition
                          as={Fragment}
                          leave="transition ease-in duration-100"
                          leaveFrom="opacity-100"
                          leaveTo="opacity-0"
                        >
                          <Listbox.Options className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-md bg-white py-1 text-sm shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none">
                            <Listbox.Option
                              value="date-only"
                              className={({ active }) =>
                                `relative cursor-default select-none py-2 pl-10 pr-4 ${
                                  active ? 'bg-blue-100 text-blue-900' : 'text-gray-900'
                                }`
                              }
                            >
                              {({ selected }) => (
                                <>
                                  <span className={`block truncate ${selected ? 'font-medium' : 'font-normal'}`}>
                                    📅 Date Only
                                  </span>
                                  {selected ? (
                                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-blue-600">
                                      <CheckIcon className="h-4 w-4" aria-hidden="true" />
                                    </span>
                                  ) : null}
                                </>
                              )}
                            </Listbox.Option>
                            <Listbox.Option
                              value="time-only"
                              className={({ active }) =>
                                `relative cursor-default select-none py-2 pl-10 pr-4 ${
                                  active ? 'bg-blue-100 text-blue-900' : 'text-gray-900'
                                }`
                              }
                            >
                              {({ selected }) => (
                                <>
                                  <span className={`block truncate ${selected ? 'font-medium' : 'font-normal'}`}>
                                    🕐 Time Only
                                  </span>
                                  {selected ? (
                                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-blue-600">
                                      <CheckIcon className="h-4 w-4" aria-hidden="true" />
                                    </span>
                                  ) : null}
                                </>
                              )}
                            </Listbox.Option>
                            <Listbox.Option
                              value="datetime"
                              className={({ active }) =>
                                `relative cursor-default select-none py-2 pl-10 pr-4 ${
                                  active ? 'bg-blue-100 text-blue-900' : 'text-gray-900'
                                }`
                              }
                            >
                              {({ selected }) => (
                                <>
                                  <span className={`block truncate ${selected ? 'font-medium' : 'font-normal'}`}>
                                    📅🕐 Date & Time
                                  </span>
                                  {selected ? (
                                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-blue-600">
                                      <CheckIcon className="h-4 w-4" aria-hidden="true" />
                                    </span>
                                  ) : null}
                                </>
                              )}
                            </Listbox.Option>
                          </Listbox.Options>
                        </Transition>
                      </div>
                    </Listbox>
                    <p className="text-xs text-neutral-500 mt-1">
                      {(selectedElement.dateTimeVariant === 'date-only' || !selectedElement.dateTimeVariant) && 'Users will select a date only'}
                      {selectedElement.dateTimeVariant === 'time-only' && 'Users will select a time only'}
                      {selectedElement.dateTimeVariant === 'datetime' && 'Users will select both date and time'}
                    </p>
                  </div>
                )}
              </div>
          </div>
        )}

        {/* Advanced Settings */}
        <details
          className="fw-advanced"
          open={advancedOpen || !validateFieldName(selectedElement.name)}
          onToggle={(event) => setAdvancedOpen(event.currentTarget.open)}
        >
          <summary>
            {t('formBuilder.inspector.advanced', 'Advanced')}
            <ChevronDown size={16} />
          </summary>
          <div className="space-y-4">
            <div>
              <Label htmlFor="name" className="text-sm font-medium text-neutral-700 mb-2">
                Field Name
              </Label>
              <Input
                id="name"
                value={selectedElement.name}
                onChange={(e) => {
                  // Only allow lowercase letters, numbers, and hyphens
                  const filteredValue = e.target.value.replace(/[^a-z0-9-]/g, '');
                  handleUpdate('name', filteredValue);
                }}
                className={`focus:ring-2 ${
                  validateFieldName(selectedElement.name) 
                    ? 'focus:ring-blue-500 border-gray-300' 
                    : 'focus:ring-red-500 border-red-300'
                }`}
                placeholder="field-name"
              />
              <div className="mt-1 space-y-1">
                {!validateFieldName(selectedElement.name) && (
                  <p className="text-xs text-red-600 flex items-center gap-1">
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                    Must start with a letter and contain only a-z, 0-9, and hyphens (-)
                  </p>
                )}
                <p className="text-xs text-neutral-500">
                  Only lowercase letters (a-z), numbers (0-9), and hyphens (-) can be typed
                </p>
              </div>
            </div>
            {selectedElement.type !== 'image' && selectedElement.type !== 'label' && (
              <div className="space-y-3">
                <label className="flex items-center">
                  <Checkbox
                    checked={selectedElement.disabled || false}
                    onCheckedChange={(checked) => handleUpdate('disabled', checked)}
                  />
                  <span className="ml-2 text-sm text-neutral-700">Disabled</span>
                </label>
                <label className="flex items-center">
                  <Checkbox
                    checked={selectedElement.readonly || false}
                    onCheckedChange={(checked) => handleUpdate('readonly', checked)}
                  />
                  <span className="ml-2 text-sm text-neutral-700">Read only</span>
                </label>
              </div>
            )}
          </div>
        </details>

        {/* Actions */}
        <div className="pt-5 lg:hidden">
          <Button
            className="w-full fw-done"
            onClick={onDeselectElement}
          >
            Done Editing
          </Button>
        </div>
      </div>
    </section>
  );
}
