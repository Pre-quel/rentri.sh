

interface EditorProps {
  content: string;
  onChange: (content: string) => void;
  readOnly?: boolean;
}

export default function Editor({ content, onChange, readOnly = false }: EditorProps) {
  return (
    <div className="h-full">
      <textarea
        className="w-full h-full p-3 sm:p-4 text-base sm:text-sm bg-white dark:bg-gray-800 border-0 resize-none focus:outline-none text-gray-900 dark:text-gray-100 min-h-[400px] sm:min-h-[500px]"
        placeholder=""
        value={content}
        onChange={readOnly ? undefined : (e) => onChange(e.target.value)}
        readOnly={readOnly}
        spellCheck={false}
        style={{ fontFamily: 'monospace' }}
      />
    </div>
  );
}
