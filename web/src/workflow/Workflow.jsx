import React, { useLayoutEffect, useRef } from 'react'
import mountWorkflow from './editor.js'
import {wikiByNode} from '../wiki/knowledge.js'
import legacyNodes from './legacy-nodes.json'
import seed from './workflow.json'
import markup from './shell.html' with { type: 'text' }
import css from './workflow.css' with { type: 'text' }
import editorSource from './editor.js' with { type: 'text' }
import license from './LICENSE.txt' with { type: 'text' }

// The same shell and editor also power the downloadable, self-contained HTML.
const surface = `<style>${css}</style><div class="workflow">${markup}</div>`
const standalone = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>SophiMotion · 工作流编排</title>
<style>html,body{height:100%;margin:0}</style></head>
<body>${surface}
<script id="seed" type="application/json"></script>
<script type="module">
${editorSource}
mountWorkflow(document.querySelector('.workflow'), JSON.parse(document.getElementById('seed').textContent))
</script>
<!-- ${license} -->
</body></html>`

export function Workflow({ editor, hash }) {
  const host = useRef(null)
  useLayoutEffect(() => {
    const root = host.current.shadowRoot ?? host.current.attachShadow({ mode: 'open' })
    root.innerHTML = surface
    const instance = mountWorkflow(root.querySelector('.workflow'), seed, standalone, wikiByNode, legacyNodes)
    editor.current = instance
    return () => {
      editor.current = null
      instance.dispose()
      root.replaceChildren()
    }
  }, [editor])
  useLayoutEffect(() => { editor.current?.focusNode(hash.split('/')[1]) }, [hash, editor])
  return <div ref={host} className="workflowHost" role="region" aria-label="工作流编排" />
}
