import { useState, type FormEvent } from 'react';
import { ApiError, deleteProject, renameProject, type Project } from '../api/client.ts';
import { Field } from './field.tsx';
import { Button } from './states.tsx';

const failureText = (cause: unknown) =>
  cause instanceof ApiError ? cause.message : 'That did not work. Try again.';

/** Rename and delete for one group. Deleting asks for the name, because it cannot be undone from here. */
export function GroupSettings({ project, onRenamed }: { project: Project; onRenamed: () => void }) {
  const [name, setName] = useState(project.name);
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState<'rename' | 'delete' | null>(null);
  const [error, setError] = useState<{ at: 'rename' | 'delete'; text: string } | null>(null);
  const trimmed = name.trim();

  async function run(at: 'rename' | 'delete', action: () => Promise<void>) {
    setBusy(at);
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError({ at, text: failureText(cause) });
    } finally {
      setBusy(null);
    }
  }

  function handleRename(event: FormEvent) {
    event.preventDefault();
    if (!trimmed || trimmed === project.name) return;
    void run('rename', async () => {
      await renameProject(project.id, trimmed, new AbortController().signal);
      onRenamed();
    });
  }

  function handleDelete(event: FormEvent) {
    event.preventDefault();
    if (confirm.trim() !== project.name.trim()) return;
    void run('delete', async () => {
      await deleteProject(project.id, new AbortController().signal);
      // A full load: the deleted group must not survive in any list held in memory.
      window.location.assign('/');
    });
  }

  return (
    <section className="mt-12 border-t border-line pt-8" aria-labelledby="group-heading">
      <h2 id="group-heading" className="text-section font-semibold text-ink">
        Group
      </h2>
      <form onSubmit={handleRename} className="mt-4 flex max-w-md flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <Field
            id="group-name"
            label="Name"
            value={name}
            maxLength={200}
            onChange={(event) => setName(event.target.value)}
            inputClassName="w-full"
          />
        </div>
        <Button
          type="submit"
          loading={busy === 'rename'}
          disabled={!trimmed || trimmed === project.name}
        >
          Rename
        </Button>
      </form>
      {error?.at === 'rename' && (
        <p role="alert" className="mt-2 text-label text-text-danger">
          {error.text}
        </p>
      )}

      <form onSubmit={handleDelete} className="mt-8 max-w-md">
        <p className="text-body text-ink-2">
          Deleting removes this group and its alerts, and its keys stop working. This cannot be
          undone.
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1">
            <Field
              id="group-delete-confirm"
              label={`Type ${project.name} to delete`}
              value={confirm}
              autoComplete="off"
              onChange={(event) => setConfirm(event.target.value)}
              inputClassName="w-full"
            />
          </div>
          <Button
            type="submit"
            loading={busy === 'delete'}
            disabled={confirm.trim() !== project.name.trim()}
          >
            Delete group
          </Button>
        </div>
        {error?.at === 'delete' && (
          <p role="alert" className="mt-2 text-label text-text-danger">
            {error.text}
          </p>
        )}
      </form>
    </section>
  );
}
