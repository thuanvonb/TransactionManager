import { Workspace } from './components/Workspace';
import { useDataFile } from './useDataFile';

const supported = 'showOpenFilePicker' in window;

export function App() {
  const data = useDataFile();

  if (supported && data.session) return <Workspace data={data} session={data.session} />;

  return (
    <main className="welcome">
      <h1>Transaction Manager</h1>
      {!supported ? (
        <p className="alert">This browser cannot save to a local file. Open the app in Chrome or Edge on a desktop.</p>
      ) : (
        <section className="card">
          <h2>Data file</h2>
          <span className="muted">No file open.</span>
          <div className="row">
            {data.lastName && (
              <button className="primary" onClick={data.reopen} disabled={data.busy}>Reopen {data.lastName}</button>
            )}
            <button onClick={data.openFile} disabled={data.busy}>Open file</button>
            <button onClick={data.createFile} disabled={data.busy}>New file</button>
          </div>
          {data.error && <span role="alert" className="alert">{data.error}</span>}
        </section>
      )}
    </main>
  );
}
