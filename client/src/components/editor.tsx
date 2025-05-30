

interface EditorProps {
  content: string;
  onChange: (content: string) => void;
}

export default function Editor({ content, onChange }: EditorProps) {
  return (
    <div className="h-full">
      <textarea
        className="w-full h-full p-4 text-sm bg-white dark:bg-gray-800 border-0 resize-none focus:outline-none text-gray-900 dark:text-gray-100 min-h-[500px]"
        placeholder=""
        value={content}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
        style={{ fontFamily: 'monospace' }}
      />
    </div>
  );
}
