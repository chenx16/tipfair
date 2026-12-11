export const inputClass =
  "w-full rounded border border-zinc-300 bg-transparent px-2 py-1 aria-[invalid=true]:border-red-600 dark:border-zinc-700";

function errorId(name: string): string {
  return `${name.replaceAll(".", "-")}-error`;
}

/** aria props linking an invalid input to its error message. */
export function errorProps(
  name: string,
  errors: Record<string, string>,
): { "aria-invalid": true; "aria-describedby": string } | Record<string, never> {
  return name in errors ? { "aria-invalid": true, "aria-describedby": errorId(name) } : {};
}

interface FieldErrorProps {
  name: string;
  errors: Record<string, string>;
}

/** The field's error message, or nothing. */
export function FieldError({ name, errors }: FieldErrorProps): React.JSX.Element | null {
  const message = errors[name];
  if (!message) return null;
  return (
    <p id={errorId(name)} className="text-sm text-red-700 dark:text-red-400">
      {message}
    </p>
  );
}
