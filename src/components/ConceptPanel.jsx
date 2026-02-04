import './ConceptPanel.css';

// Simple markdown-like rendering: **bold** and bullet points
function renderText(text) {
  if (!text) return null;
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    return <span key={i}>{part}</span>;
  });
}

export default function ConceptPanel({ explanation }) {
  return (
    <div className="concept-panel">
      <h2>Concept Explanation</h2>
      <div className="concept-text">
        {renderText(explanation)}
      </div>
    </div>
  );
}
