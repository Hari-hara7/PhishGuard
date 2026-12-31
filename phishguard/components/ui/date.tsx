export function ConfirmedDate({ value }: { value: number }) {
  if (!value) return <>Date unavailable</>;
  const date = new Date(value);
  return (
    <time dateTime={date.toISOString()}>
      {date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
    </time>
  );
}
