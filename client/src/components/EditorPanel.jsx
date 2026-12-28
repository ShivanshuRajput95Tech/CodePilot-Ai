import Editor from '@monaco-editor/react';
import { Code2, FileCode2, FileUp, FolderKanban, Save, Sparkles } from 'lucide-react';
import { LANGUAGES, SOURCE_FILE_PATTERN, languageFromFileName } from '../lib/constants';

export function EditorPanel({
  code, setCode, language, setLanguage, fileName, setFileName,
  projectFiles, projectId, busy,
  onUploadFile, onUploadProjectFiles, onSelectProjectFile, onClearProjectFiles,
  onReviewCode, onReviewProject, onSaveToProject
}) {
  return <section className="panel editor-panel">
    <div className="panel-head">
      <div className="panel-title"><div className="panel-icon"><Code2 size={16} /></div><div><b>Source code</b><small>Paste code or upload a file</small></div></div>
      <div className="upload-actions">
        <label className="upload-btn"><FileUp size={15} /> Upload file<input type="file" accept=".js,.jsx,.ts,.tsx,.py,.java,.cpp,.c,.go,.rs,.html,.css,.sql,.json,.txt" onChange={e => onUploadFile(e.target.files?.[0])} /></label>
        <label className="upload-btn"><FolderKanban size={15} /> Add project files<input type="file" multiple accept={SOURCE_FILE_PATTERN ? '.js,.jsx,.ts,.tsx,.py,.java,.cpp,.c,.go,.rs,.html,.css,.sql' : undefined} onChange={e => onUploadProjectFiles(e.target.files)} /></label>
      </div>
    </div>

    <div className="project-file-tabs">
      {projectFiles.map(file => <button key={file.fileName} className={`project-file-tab ${file.fileName === fileName ? 'selected' : ''}`} onClick={() => onSelectProjectFile(file)}>{file.fileName}</button>)}
      {projectFiles.length > 0 && <button className="project-clear" onClick={onClearProjectFiles}>Clear project</button>}
    </div>

    <div className="editor-toolbar">
      <div className="file-tab"><FileCode2 size={14} />{fileName}<span className="unsaved-dot" /></div>
      <select value={language} onChange={e => setLanguage(e.target.value)}>{LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}</select>
      <span className="editor-meta">{String(code ?? '').split('\n').length} lines · {String(code ?? '').length} chars</span>
    </div>

    <div className="editor-wrap"><Editor height="430px" language={language} theme="vs-dark" value={code ?? ''}
      onChange={v => setCode(v || '')}
      options={{ fontSize: 13, minimap: { enabled: false }, padding: { top: 18 }, scrollBeyondLastLine: false, wordWrap: 'on', automaticLayout: true, tabSize: 2, renderLineHighlight: 'all' }} /></div>

    <div className="editor-footer"><span><span className="live-dot" /> Editor ready</span><span>Max 60 KB per file</span></div>

    <div className="review-action">
      <div><b>Ready for review?</b><small>Gemini will analyze your code and suggest improvements.</small></div>
      <div className="review-buttons">
        {projectId && <button className="secondary-btn" onClick={onSaveToProject} disabled={busy}><Save size={15} /> Save files</button>}
        <button className="primary" onClick={onReviewCode} disabled={busy}>{busy ? <><span className="button-spinner" /> Analyzing...</> : <><Sparkles size={16} /> Review code</>}</button>
        {projectFiles.length >= 2 && <button className="secondary-btn" onClick={onReviewProject} disabled={busy}><FolderKanban size={15} /> Review {projectFiles.length} files together</button>}
      </div>
    </div>
  </section>;
}
