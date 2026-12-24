export const localKey=document.querySelector('meta[name="q-local"]')?.content
export function studioRequest(board,op,body={},signal){
  if(!localKey)throw Error('请先启动本机工作台。')
  return fetch('/studio',{method:'POST',redirect:'error',signal,
    headers:{'Content-Type':'application/json','X-Sophi-Session':localKey},
    body:JSON.stringify({...body,board,op})})
}
export async function studioCall(...args){
  const result=await studioRequest(...args)
  if(!result.ok)throw Error('本机服务已重启，请刷新网页。')
  const data=await result.json()
  if(data.error)throw Error(data.error)
  return data
}
