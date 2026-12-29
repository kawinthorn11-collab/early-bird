import type { ListeningEdition } from './listeningSearch';

export function StoryCredit({edition:ed,original,illustrated}:{edition:ListeningEdition;original?:boolean;illustrated?:boolean}) {
  return original ? <small lang="en">{ed.rights}</small> :
      <details className="listen-by">
        <summary><span lang="en">{ed.author}</span> · CC BY 3.0</summary>
        <small>{illustrated && ed.illustrator && <>ภาพโดย <span lang="en">{ed.illustrator}</span> · <a href={'https://github.com/global-asp/asp-imagebank/tree/master/medium/'+ed.id} target="_blank" rel="noreferrer">ภาพต้นฉบับ</a> · </>}{ed.rights} · <a href={'https://github.com/global-asp/asp-source/blob/master/en/'+encodeURIComponent(ed.file)}
          target="_blank" rel="noreferrer">ต้นฉบับ</a> · <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a>
          {ed.adapted?' · ปรับถ้อยคำและวรรคตอน':' · ปรับวรรคตอน'} · เสียงสังเคราะห์ Kokoro</small>
      </details>;
}
