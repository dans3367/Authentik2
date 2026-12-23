import { useEffect } from 'react';
import { FormWizard } from '@/components/form-builder/form-wizard';
import { FormEditorPicker } from '@/components/form-builder/form-editor-picker';
import { useLocation, useSearchParams } from 'wouter';
import { Loader2 } from 'lucide-react';
import { useReduxAuth } from '@/hooks/useReduxAuth';
import { useTranslation as useI18n } from 'react-i18next';
import { usePermissions } from '@/hooks/usePermissions';

export default function AddForm() {
  const { isAuthenticated, isLoading: authLoading, isInitialized } = useReduxAuth();
  const [, setLocation] = useLocation();
  const [params, setParams] = useSearchParams();
  const { hasPermission, isLoading: permsLoading } = usePermissions();
  const editor = params.get('editor');
  const layout = params.get('layout');
  // The picker supplies the initial layout once. Reloads use the edited draft.
  useEffect(() => {
    if (editor !== 'manual' || !layout || !isInitialized || authLoading || permsLoading) return;
    const next = new URLSearchParams(params);
    next.delete('layout');
    setParams(next, { replace: true });
  }, [editor, layout, params, setParams, isInitialized, authLoading, permsLoading]);
  const { t } = useI18n();

  const needsAuthRedirect = isInitialized && !authLoading && !isAuthenticated;
  const needsPermRedirect =
    isInitialized && isAuthenticated && !permsLoading && !hasPermission('forms.create');

  useEffect(() => {
    if (needsAuthRedirect) {
      setLocation('/auth');
    } else if (needsPermRedirect) {
      setLocation('/forms');
    }
  }, [needsAuthRedirect, needsPermRedirect, setLocation]);

  if (!isInitialized || authLoading || permsLoading || needsAuthRedirect || needsPermRedirect) {
    return (
      <div className="min-h-screen p-6 flex items-center justify-center">
        <div className="flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin" />
          <span className="ml-4">{t('auth.authenticating', 'Authenticating...')}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      {editor === 'ai' || editor === 'manual' ? (
        <FormWizard key={editor} startWithAI={editor === 'ai'}
          initialLayout={layout === 'wizard' || layout === 'traditional' ? layout : undefined} />
      ) : (
        <FormEditorPicker
          open
          onClose={() => setLocation('/forms')}
          onChoose={choice => {
            const next = new URLSearchParams(params);
            next.set('editor', choice.editor);
            next.set('layout', choice.layout);
            setParams(next, { replace: true });
          }}
        />
      )}
    </div>
  );
}
