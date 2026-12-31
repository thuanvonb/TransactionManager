import { useEffect, useRef, type FormEvent, type ReactNode } from 'react';

/** A native modal dialog, which keeps the focus inside and closes on Escape. */
export function Dialog(props: {
  title: string;
  drawer?: boolean;
  onClose: () => void;
  onSubmit: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    props.onSubmit();
  };

  return (
    <dialog
      ref={ref}
      className={props.drawer ? 'drawer' : 'modal'}
      aria-label={props.title}
      onCancel={(event) => {
        event.preventDefault();
        props.onClose();
      }}
    >
      <form onSubmit={submit} noValidate>
        <div className="between">
          <h2>{props.title}</h2>
          <button type="button" className="link muted" onClick={props.onClose} aria-label="Close">
            ✕
          </button>
        </div>
        {props.children}
      </form>
    </dialog>
  );
}

export function ConfirmDelete(props: { title: string; text: string; onClose: () => void; onConfirm: () => string }) {
  return (
    <Dialog
      title={props.title}
      onClose={props.onClose}
      onSubmit={() => {
        if (!props.onConfirm()) props.onClose();
      }}
    >
      <span className="muted">{props.text}</span>
      <div className="row end">
        <button type="button" onClick={props.onClose}>Cancel</button>
        <button type="submit" className="danger">Delete</button>
      </div>
    </Dialog>
  );
}
