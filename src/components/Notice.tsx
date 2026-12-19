export default function Notice({ msg, error }: { msg?: string; error?: string }) {
  if (!msg && !error) return null;
  return <p className={`notice${error ? " err" : ""}`} role="status">{error || msg}</p>;
}
