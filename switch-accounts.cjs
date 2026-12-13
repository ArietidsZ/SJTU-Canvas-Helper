const { chromium } = require("playwright")
const path = require("node:path")
const assert = require("node:assert/strict")
const root = path.resolve(process.argv[2] || "dist")
;(async () => {
  const browser = await chromium.launch({channel:"chromium", headless:true})
  const p = await browser.newPage({ viewport:{width:1160,height:830}, locale:"zh-CN",serviceWorkers:"block" })
  const errors = []
  p.on("pageerror",e=>errors.push(e.message))
  p.on("console",m=>{if(m.type()==="error")console.error(m.text().slice(0,350))})
  p.setDefaultTimeout(7000)
  try {
    await p.context().route("**/*", async r=>{
      const u=new URL(r.request().url())
      if (u.host!=="canvas.test")return r.abort()
      const file=path.resolve(root, u.pathname==="/settings"?"index.html":"."+u.pathname)
      if(!file.startsWith(root+path.sep))return r.abort()
      return r.fulfill({path:file}).catch(()=>r.abort())
    })
    await p.addInitScript(()=>{
      const common={token:"",account_type:"Default",save_path:"D:\\Courses",serve_as_plaintext:"md,txt",
        oauth_consumer_key:"",ja_auth_cookie:"",video_cookies:"",proxy_port:3030,course_assignment_file_bindings:{},
        show_alert_map:{},llm_api_key:"",llm_base_url:"https://model.test/v1",llm_model:"fixture",llm_temperature:null,
        llm_api_keys:[],llm_active_api_key:"",theme:"light",compact_mode:false,color_primary:"#00b96b",mcp_enabled:false,mcp_port:3100,debug_mode:false}
      const db={Default:{...common,token:"original-A",theme:"dark"},Study:{...common,token:"original-B"},新账号:{...common,save_path:""}}
      const t=window.fixture={db,current:"Default",writes:[],log:[]}
      let next=1
      window.__TAURI_EVENT_PLUGIN_INTERNALS__={unregisterListener(){}}
      window.__TAURI_INTERNALS__={
        metadata:{currentWindow:{label:"main"},currentWebview:{label:"main"}},
        transformCallback:()=>next++,unregisterCallback(){},convertFileSrc:()=>"",
        async invoke(c,args={}){
          t.log.push(c)
          switch(c){
            case "get_config": return structuredClone(db[t.current])
            case "read_account_info": return {current_account:t.current,all_accounts:Object.keys(db)}
            case "save_config":
              if(Object.getOwnPropertySymbols(args.config).length) throw new Error("leaked draft")
              t.writes.push(t.current);db[t.current]=structuredClone(args.config);return
            case "switch_account":
              if (t.hold) await new Promise(resolve=>{t.proceed=resolve})
              if(t.fail)throw "服务暂时不可用"
              t.current=args.account;return
            case "delete_account":delete db[args.account];t.current="Default";return
            case "test_token":return new Promise(resolve=>{t.answer=()=>resolve({name:"旧账号用户"})})
            case "check_path":case "check_extra_login_status":return true
            case "get_me":return {id:1,name:t.current}
            case "list_external_agents":case "list_courses":case "list_accounts":return []
            case "app_data":return args.request?.op==="overview"?{directory:"D:/test",totalBytes:0,categories:[]}: []
            case "downloaded_files":return {directory:db[t.current].save_path,files:[],totalBytes:0,warnings:[],busy:false}
            case "plugin:app|version":return "3.0.15"
            case "plugin:event|listen":return next++
            default:return null
          }
        }
      }
    })
    await p.goto("https://canvas.test/settings")
    const combo=(name)=>p.getByRole("combobox",{name})
    const choose=async(name,option)=>{
      await combo(name).click()
      await p.getByRole("option",{name:option,exact:true}).click()
    }
    const token=p.getByLabel("Canvas Token",{exact:true}).and(p.locator("input"))
    await combo("选择账号").waitFor()
    assert.equal(await token.inputValue(),"original-A")
    assert.equal(await p.getByRole("button",{name:"保存全部设置",exact:true}).count(),1)
    await p.screenshot({path:"canvas-account-dark.png"})
    await p.evaluate(()=>window.fixture.hold=true)
    await p.getByRole("button",{name:"测试 Canvas Token"}).click()
    await choose("选择账号","新账号")
    await p.getByText("正在切换账号…").waitFor()
    assert.equal(await token.count(),0)
    await p.evaluate(()=>{window.fixture.hold=false;window.fixture.proceed()})
    await combo("当前账号").waitFor()
    await p.evaluate(()=>window.fixture.answer())
    assert.equal(await token.inputValue(),"")
    await p.screenshot({path:"canvas-new-account.png"})
    await p.setViewportSize({width:740,height:730})
    await p.screenshot({path:"canvas-new-account-narrow.png"})
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
    await p.setViewportSize({width:1160,height:830})
    assert.equal(await p.getByText(/旧账号用户/).count(),0)
    await choose("当前账号","Study")
    await combo("选择账号").waitFor()
    assert.equal(await token.inputValue(),"original-B")
    await token.fill("edited-B")
    await p.setViewportSize({width:1310,height:780})
    await p.getByRole("tab",{name:"界面偏好"}).click()
    await p.getByText("当前账号：Study",{exact:true}).waitFor()
    await p.getByText("修改尚未保存",{exact:true}).waitFor()
    await p.screenshot({path:"canvas-account-dirty.png"})
    await p.getByRole("button",{name:"保存全部设置",exact:true}).click()
    await p.getByText("保存成功！").waitFor()
    await p.getByRole("tab",{name:"账号与连接"}).click()
    await choose("选择账号","Default")
    await p.getByText("当前账号：Default",{exact:true}).waitFor()
    assert.equal(await token.inputValue(),"original-A")
    assert.equal(await p.locator("html").getAttribute("data-theme"),"dark")
    await p.evaluate(()=>window.fixture.fail=true)
    await choose("选择账号","Study")
    await p.getByText(/切换账号失败/).waitFor()
    await combo("选择账号").waitFor()
    assert.equal(await token.inputValue(),"original-A")
    await p.evaluate(()=>window.fixture.fail=false)
    await choose("选择账号","Study")
    await p.getByText("当前账号：Study",{exact:true}).waitFor()
    assert.equal(await token.inputValue(),"edited-B")
    assert.equal(await p.locator("html").getAttribute("data-theme"),"light")
    await p.getByRole("button",{name:"删除当前账号"}).click()
    await p.getByText("当前账号：Default",{exact:true}).waitFor()
    assert.equal(await token.inputValue(),"original-A")
    const state = await p.evaluate(()=>({names:Object.keys(window.fixture.db),writes:window.fixture.writes,owner:window.fixture.current}))
    assert.deepEqual(state,{names:["Default","新账号"],writes:["Study"],owner:"Default"})
    assert.deepEqual(errors,[])
    console.log(browser.version(),state,"switch, wizard, stale response, save, failed switch, retry, delete: OK")
  } catch (e){
    console.error(errors,(await p.locator("body").ariaSnapshot({timeout:2000})).slice(0,2300),await p.evaluate(()=>window.fixture?.log.slice(-25)))
    await p.screenshot({path:"canvas-error.png"})
    throw e
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
