export interface ParsedChecklistTask {
  id: string;
  title: string;
  completed: boolean;
  selected: boolean;
}

export interface ParsedChecklistResult {
  suggestedTitle: string;
  tasks: ParsedChecklistTask[];
}

export interface ParsedQuestionDraft {
  id: string;
  title: string;
  description: string;
  source: 'header' | 'bullet';
  selected: boolean;
}

export function deriveTitleFromFileName(fileName: string): string {
  const cleaned = fileName.replace(/\.(md|markdown|txt)$/i, '').trim();
  return cleaned || 'Imported Checklist';
}

export function parseMarkdownChecklist(
  markdown: string,
  fileName: string
): ParsedChecklistResult {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  let suggestedTitle = '';
  let inCodeFence = false;
  const tasks: ParsedChecklistTask[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (/^(```|~~~)/.test(trimmed)) {
      inCodeFence = !inCodeFence;
      continue;
    }
    if (inCodeFence) continue;

    if (!suggestedTitle && tasks.length === 0) {
      const h1Match = trimmed.match(/^#\s+(.+?)\s*#*$/);
      if (h1Match && h1Match[1].trim()) {
        suggestedTitle = h1Match[1].trim();
        continue;
      }
    }

    const listMatch = rawLine.match(/^\s*(?:[-*+]|\d+[.)])\s+(.+)$/);
    if (!listMatch) continue;

    let itemText = listMatch[1].trim();
    let completed = false;

    const checkboxMatch = itemText.match(/^\[([ xX])\]\s+(.+)$/);
    if (checkboxMatch) {
      completed = checkboxMatch[1].toLowerCase() === 'x';
      itemText = checkboxMatch[2].trim();
    }

    if (!itemText) continue;

    tasks.push({
      id: `imp_task_${crypto.randomUUID()}`,
      title: itemText,
      completed,
      selected: true,
    });
  }

  return {
    suggestedTitle: suggestedTitle || deriveTitleFromFileName(fileName),
    tasks,
  };
}

function finalizeDescription(lines: string[]): string {
  const joined = lines.join('\n').trim();
  return joined;
}

export function parseMarkdownQuestions(
  markdown: string
): ParsedQuestionDraft[] {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const results: ParsedQuestionDraft[] = [];

  let inCodeFence = false;
  let activeHeaderItem: ParsedQuestionDraft | null = null;
  let descriptionLines: string[] = [];

  const flushActiveHeader = () => {
    if (activeHeaderItem) {
      activeHeaderItem.description = finalizeDescription(descriptionLines);
      activeHeaderItem = null;
      descriptionLines = [];
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (/^(```|~~~)/.test(trimmed)) {
      inCodeFence = !inCodeFence;
      if (activeHeaderItem) {
        descriptionLines.push(rawLine);
      }
      continue;
    }

    if (!inCodeFence) {
      const headerMatch = trimmed.match(/^(#{1,6})\s+(.+?)\s*#*$/);
      if (headerMatch && headerMatch[2].trim()) {
        flushActiveHeader();
        const draft: ParsedQuestionDraft = {
          id: `imp_q_${crypto.randomUUID()}`,
          title: headerMatch[2].trim(),
          description: '',
          source: 'header',
          selected: true,
        };
        results.push(draft);
        activeHeaderItem = draft;
        descriptionLines = [];
        continue;
      }

      const bulletMatch = rawLine.match(
        /^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?(.+)$/
      );
      if (bulletMatch) {
        const bulletText = bulletMatch[1].trim();
        if (bulletText.endsWith('?')) {
          flushActiveHeader();
          results.push({
            id: `imp_q_${crypto.randomUUID()}`,
            title: bulletText,
            description: '',
            source: 'bullet',
            selected: true,
          });
          continue;
        }
      }
    }

    if (activeHeaderItem) {
      descriptionLines.push(rawLine);
    }
  }

  flushActiveHeader();
  return results;
}
