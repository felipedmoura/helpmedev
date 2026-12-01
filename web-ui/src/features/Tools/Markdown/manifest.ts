import { lazy } from 'react';
import { FileText } from 'lucide-react';

import { ToolCategory } from '_enums/Tool/ToolCategory';
import { defineKitTool } from '_features/Tools/Kit/define';
import { fourLocales } from '_features/Tools/Kit/messages';

export const markdownPreview = defineKitTool({
  id: 'markdown-preview',
  category: ToolCategory.Formatters,
  icon: FileText,
  tags: ['markdown', 'md', 'preview', 'readme', 'commonmark', 'gfm', 'render', 'table', 'checklist'],
  name: fourLocales('Markdown Preview', 'Prévia de Markdown', 'Vista previa de Markdown', 'Aperçu Markdown'),
  description: fourLocales(
    'Write Markdown and see it rendered live. Headings, lists, tables, code and links, with a renderer that never runs pasted HTML or scripts.',
    'Escreva Markdown e veja o resultado ao vivo. Títulos, listas, tabelas, código e links, com um renderizador que nunca executa HTML ou scripts colados.',
    'Escribe Markdown y míralo renderizado en vivo. Títulos, listas, tablas, código y enlaces, con un renderizador que nunca ejecuta HTML ni scripts pegados.',
    'Écrivez du Markdown et voyez le rendu en direct. Titres, listes, tableaux, code et liens, avec un moteur qui n’exécute jamais le HTML ni les scripts collés.',
  ),
  extra: fourLocales(
    {
      preview: 'Preview',
      copyHtml: 'Copy HTML',
      empty: 'Nothing to preview yet.',
      safe: 'Nothing you paste is ever executed: raw HTML is shown as text, only http, https and mailto links are kept, and remote images are not loaded.',
      imageBlocked: 'Image not loaded: {{alt}}',
      truncated: 'The document is very long, so only the first part is shown.',
      taskDone: 'Done',
      taskOpen: 'Not done',
    },
    {
      preview: 'Prévia',
      copyHtml: 'Copiar HTML',
      empty: 'Nada para mostrar ainda.',
      safe: 'Nada do que você cola é executado: HTML cru aparece como texto, só links http, https e mailto são mantidos e imagens remotas não são carregadas.',
      imageBlocked: 'Imagem não carregada: {{alt}}',
      truncated: 'O documento é muito longo, então só o começo é mostrado.',
      taskDone: 'Feito',
      taskOpen: 'Pendente',
    },
    {
      preview: 'Vista previa',
      copyHtml: 'Copiar HTML',
      empty: 'Aún no hay nada que mostrar.',
      safe: 'Nada de lo que pegas se ejecuta: el HTML crudo se muestra como texto, solo se conservan los enlaces http, https y mailto, y las imágenes remotas no se cargan.',
      imageBlocked: 'Imagen no cargada: {{alt}}',
      truncated: 'El documento es muy largo, así que solo se muestra el principio.',
      taskDone: 'Hecho',
      taskOpen: 'Pendiente',
    },
    {
      preview: 'Aperçu',
      copyHtml: 'Copier le HTML',
      empty: 'Rien à afficher pour l’instant.',
      safe: 'Rien de ce que vous collez n’est exécuté : le HTML brut s’affiche comme du texte, seuls les liens http, https et mailto sont conservés et les images distantes ne sont pas chargées.',
      imageBlocked: 'Image non chargée : {{alt}}',
      truncated: 'Le document est très long : seul le début est affiché.',
      taskDone: 'Fait',
      taskOpen: 'À faire',
    },
  ),
  references: [
    { label: 'CommonMark', url: 'https://spec.commonmark.org/' },
    { label: 'GitHub Flavored Markdown', url: 'https://github.github.com/gfm/' },
  ],
  component: lazy(() => import('./MarkdownPreview')),
});
