import type { Placement } from "../content/engineering-workflow";

export function FileTarget({
  file,
  practice = false,
}: {
  file: string;
  practice?: boolean;
}) {
  return (
    <p
      className="my-2 text-sm [overflow-wrap:anywhere]"
      data-file-target={file}
    >
      <strong>File:</strong> <code>{file}</code>
      {practice && <> · Practice variant, not a change to the project file.</>}
    </p>
  );
}

export function WorkflowDetails({ placement }: { placement: Placement }) {
  return (
    <>
      {placement.note && <p className="my-2 text-sm">{placement.note}</p>}
      {placement.setup && (
        <details className="my-2">
          <summary>File setup and wiring</summary>
          {placement.setup.map(({ file, source, note }, index) => (
            <div key={file + index}>
              {note && <p>{note}</p>}
              <FileTarget file={file} />
              <pre>
                <code>{source}</code>
              </pre>
            </div>
          ))}
        </details>
      )}
      {placement.beforeVerify && (
        <div
          className="my-3 text-sm [overflow-wrap:anywhere]"
          data-before-verify=""
        >
          <strong>Before you run</strong>
          <ol className="list-decimal pl-5">
            {placement.beforeVerify.map(({ text, code }) => (
              <li key={text}>
                {text}
                {code && (
                  <>
                    {" "}
                    <code>{code}</code>
                  </>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
      <p
        className="my-2 text-sm [overflow-wrap:anywhere]"
        data-verify-command=""
      >
        <strong>Run / verify from the repo root:</strong>{" "}
        <code>{placement.verify}</code>
      </p>
    </>
  );
}
