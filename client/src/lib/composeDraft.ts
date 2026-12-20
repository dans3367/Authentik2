import type { ComposeOptions } from "@shared/emailCompose";

export function blankDraft(options: ComposeOptions) {
  return {
    to: [] as string[],
    list: "",
    subject: "",
    template: "",
    content: "",
    tags: [] as string[],
    replyTo: options.replyTo,
    scheduled: false,
    scheduleDate: "",
    scheduleTime: "",
    files: [] as File[],
    recipientsInput: "",
    tagsInput: "",
  };
}

export type ComposeDraft = ReturnType<typeof blankDraft>;

// IndexedDB keeps File objects intact without base64 or localStorage size limits.
export function composeDraft(key: string, value?: ComposeDraft | null): Promise<ComposeDraft | undefined> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("compose-email", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("drafts");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("drafts", value === undefined ? "readonly" : "readwrite");
      const store = tx.objectStore("drafts");
      const read = value === undefined ? store.get(key) : undefined;
      if (value === null) store.delete(key);
      else if (value) store.put(value, key);
      tx.oncomplete = () => resolve(read?.result);
      tx.onabort = () => reject(tx.error);
      db.close();
    };
  });
}
