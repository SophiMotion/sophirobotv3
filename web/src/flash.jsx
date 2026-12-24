import React,{useEffect,useState,useRef} from 'react'
import {ESPLoader,Transport} from 'esptool-js'
import {FileUp,Plug,Upload,Unplug} from 'lucide-react'
import {PanelTitle,serialOK,SerialHelp} from './connections'

// Support one explicit, sector-aligned ESP32 executable image per operation.
export async function inspect(data){
  const view=new DataView(data.buffer,data.byteOffset,data.byteLength)
  if(data.length<32||data[0]!==0xe9||!data[1]||data[1]>16)throw Error('无效的 ESP32 可执行镜像头。')
  let end=24,checksum=0xef
  for(let n=0;n<data[1];n++){
    if(end+8>data.length)throw Error('固件段头不完整。')
    const start=end+8
    end=start+view.getUint32(end+4,true)
    if(end>=data.length)throw Error('固件数据不完整。')
    for(let i=start;i<end;i++)checksum^=data[i]
  }
  const size=(Math.floor(end/16)+1)*16
  if(data[size-1]!==checksum)throw Error('固件段校验失败。')
  if(data[23]===1){
    const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',data.subarray(0,size)))
    if(!digest.every((v,i)=>data[size+i]===v))throw Error('固件摘要与文件不匹配。')
  }
  return view.getUint16(12,true)
}
export function Flash({connection,writing}){
  const [image,setImage]=useState(),[address,input]=useState(''),[ack,check]=useState(false)
  const [result,notice]=useState(''),[logs,log]=useState([]),[progress,setProgress]=useState(0)
  const [stage,stageTo]=useState(''),[board,detect]=useState(null)
  const active=useRef(),selection=useRef(0)
  const busy=!!stage,offset=Number(address)
  const aligned=/^0x[0-9a-f]{1,8}$/i.test(address)&&offset%4096===0
  const match=image&&board&&board.id===image.id
  const fits=match&&aligned&&Math.ceil((offset+image.data.length)/4096)*4096<=board.bytes
  function line(text){if(text.trim())log(old=>[text.trim().slice(0,320),...old].slice(0,8))}
  async function close(){
    const c=active.current
    active.current=null;detect(null);connection(false);check(false)
    if(c?.transport)await c.transport.disconnect().catch(()=>{})
  }
  useEffect(()=>()=>{close()},[])
  async function pick(e){
    const file=e.target.files[0],seq=++selection.current
    setImage(null);notice('');check(false);setProgress(0)
    if(!file)return
    try{
      if(!/\.bin$/i.test(file.name)||file.size>32*1024*1024)throw Error('请选择不超过 32 MiB 的 .bin 文件。')
      const data=new Uint8Array(await file.arrayBuffer())
      const id=await inspect(data)
      if(seq===selection.current)setImage({name:file.name,data,id})
    }catch(e){if(seq===selection.current)notice(e.message)}
  }
  async function connect(){
    if(active.current)return
    const c=active.current={}
    notice('');stageTo('识别中');log([]);setProgress(0)
    try{
      const port=await navigator.serial.requestPort()
      if(active.current!==c)return
      port.addEventListener?.('disconnect',()=>{
        if(active.current!==c||writing.current)return
        notice('控制板已断开，请重新识别。');close()
      },{once:true})
      const transport=c.transport=new Transport(port,false)
      const loader=c.loader=new ESPLoader({transport,baudrate:115200,terminal:{clean:()=>log([]),write:line,writeLine:line}})
      await loader.main()
      if(active.current!==c){await transport.disconnect().catch(()=>{});return}
      const size=await loader.detectFlashSize()
      const {IMAGE_CHIP_ID:id,CHIP_NAME:name}=loader.chip
      if(!name.startsWith('ESP32')||!size||!loader.IS_STUB||loader.secureDownloadMode)throw Error('芯片、容量或下载模式不支持本流程。')
      if(active.current!==c)return
      detect({name,id,bytes:loader.flashSizeBytes(size),size})
      connection(true)
    }catch(e){notice(e.name==='NotFoundError'?'已取消选择串口':String(e.message||e));await close()}
    finally{stageTo('')}
  }
  async function write(){
    if(busy||!active.current||!ack||!fits)return
    if(!window.confirm('写入 '+board.name+' 的 '+address+'，将覆盖对应扇区。确认已核对分区表、备份并隔离电机电源？'))return
    const {loader}=active.current
    stageTo('正在写入');writing.current=true;notice('');check(false)
    try{
      await loader.writeFlash({fileArray:[{data:image.data,address:offset}],flashMode:'keep',flashSize:'keep',flashFreq:'keep',eraseAll:false,compress:true,
        reportProgress:(_,sent,total)=>setProgress(Math.round(75*sent/total))})
      stageTo('读回校验')
      const copy=await loader.readFlash(offset,image.data.length,(_,n,size)=>setProgress(75+Math.round(24*n/size)))
      if(copy.length!==image.data.length||!copy.every((b,i)=>b===image.data[i]))throw Error('读回内容与原文件不一致，请保持电机断电并检查固件。')
      await loader.after('hard_reset')
      setProgress(100);notice('烧录完成，已逐字节读回校验并请求复位。')
    }catch(e){notice('未完成 · '+(e.message||e))}
    finally{await close();stageTo('');writing.current=false}
  }
  return <div className="portPanel">
    <PanelTitle title="程序烧录" status={stage||board?.name||'未连接'} live={!!board}/>
    <SerialHelp/>
    <p>ESP32 系列 · esptool-js 通过 USB 串口写入。请隔离电机电源，识别芯片时控制板可能复位。</p>
    <h3>1　选择本地固件</h3>
    <label className="filePick"><FileUp/>{image?.name||'选择 .bin 文件'}<input aria-label="固件文件" type="file" accept=".bin" disabled={busy} onChange={pick}/></label>
    {image&&<p>{image.data.length.toLocaleString()} 字节 · 镜像芯片 ID {image.id}</p>}
    <label className="field">写入地址<input placeholder="根据分区表填写 0x… " disabled={busy} value={address} onChange={e=>{input(e.target.value.trim());check(false)}}/></label>
    {address&&!aligned&&<p className="warn">地址必须为 0x 开头的十六进制数，按 4 KiB 对齐。</p>}
    <div className="separated"><h3>2　识别控制板</h3>
      <button className="outline" disabled={!serialOK||busy} onClick={board?close:connect}>{board?<><Unplug/>断开烧录串口</>:<><Plug/>选择串口并识别</>}</button>
      {board&&<p>{board.name} · {board.size} · 目标芯片 ID {board.id}</p>}
      {board&&image&&(!match||aligned&&!fits)&&<p className="warn">{match?'写入范围超出 Flash 容量。':'镜像与芯片型号不匹配。'}</p>}
    </div>
    <div className="separated"><h3>3　写入与读回校验</h3>
      <label className="check"><input type="checkbox" checked={ack} onChange={e=>check(e.target.checked)} disabled={!fits||busy}/>已确认镜像来源、板型、分区和备份</label>
      <button className="button" disabled={!fits||!ack||busy} onClick={write}><Upload/>{stage||'开始烧录'}</button>
      <div className="inline"><progress max="100" value={progress}/>{progress}%</div>
      <p>仅写指定镜像占用的扇区。写入及读回期间请保持供电、串口和页面连接。</p>
    </div>
    {result&&<p role="alert" className={progress===100?'good':''}>{result}</p>}
    {logs.length>0&&<pre>{logs.join('\n')}</pre>}
  </div>
}
