/** Keep an academic title's last word and Roman numeral on the same line. */
export function SubjectTitleText({ name }: { name: string }) {
  const suffix = /^(.*?)(\S+)\s+([IVXLCDM]+)$/.exec(name);
  if (!suffix) return <>{name}</>;
  return (
    <>
      {suffix[1]}
      <span className="whitespace-nowrap">
        {suffix[2]} {suffix[3]}
      </span>
    </>
  );
}
