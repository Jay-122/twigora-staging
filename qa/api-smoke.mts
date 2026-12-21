import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { test } from "node:test";
import { fixture } from "./fixture-middleware.ts";
type Middleware = (req:any,res:any,next:()=>void)=>void;
let middleware: Middleware;
(fixture().configureServer as any)({middlewares:{use(fn:Middleware){middleware=fn;}}});
function request(raw: Request) {
  return new Promise<Response>(async (resolve,reject) => {
    const requestData = await raw.text();
    const req: any = Readable.from(requestData ? [Buffer.from(requestData)] : []);
    Object.assign(req,{url:raw.url,method:raw.method,headers:Object.fromEntries(raw.headers)});
    let status = 200, headers = {};
    const res = { writeHead(s:number,h:object){status=s;headers=h;},end(body?:string){resolve(new Response(body,{status,headers}));} };
    await middleware(req,res,()=>reject(Error("Unexpected network path: "+raw.url)));
  });
}
let fixtureModelInput: unknown = null;
let useSyntheticModel = false;
let plannedModelReplies: string[] | null = null;
const modelSystems: string[] = [];
globalThis.fetch = async (input,init) => {
  const req = new Request(input,init);
  if (req.url === "https://api.groq.com/openai/v1/chat/completions") {
    assert.equal(useSyntheticModel,true,"Unexpected model request.");
    fixtureModelInput = await req.json();
    if (plannedModelReplies) {
      const payload = fixtureModelInput as { messages: {role:string; content:string}[] };
      modelSystems.push(payload.messages[0].content);
      assert.ok(plannedModelReplies.length, "Unexpected retry");
      return Response.json({choices:[{message:{content:plannedModelReplies.shift()}}]});
    }
    return Response.json({choices:[{message:{content:"A heap example: sift the root down."}}]});
  }
  return request(req);
};
const origin = "http://127.0.0.1:4173";
let mainToken = "", second = "", project = 0, chat = 0, msg = 0, branch = 0, rm = 0, node = 0, file = 0, goal = 0;
async function signIn(email = "tester@example.test", signup = false) {
  const r=await fetch(origin+"/fixture/auth/v1/"+(signup ? "signup" : "token?grant_type=password"),{method:"POST",body:JSON.stringify({email,password:"TwigoraFixture123"})});
  assert.equal(r.status,200); return (await r.json()).access_token;
}
async function action(action:string,args:object={},token=mainToken,status=200) {
  const headers: Record<string,string> = {"content-type":"application/json"};
  if(token) headers.authorization="Bearer "+token;
  const r=await fetch(origin+"/api/actions",{method:"POST",headers,body:JSON.stringify({action,args})});
  const d=await r.json();
  assert.equal(r.status,status,action+": "+JSON.stringify(d).slice(0,220)); return d;
}
test("Twigora’s action handler with local auth and data fixtures",async t=>{
  await t.test("unauthenticated normal request gets sign-in requirement", async()=>{await action("getState",{},"",401);});
  await t.test("fixture login and signup with two accounts", async()=>{mainToken=await signIn(); second=await signIn("other@example.test",true); assert.notEqual(mainToken,second);});
  await t.test("fresh account has no projects, files or chats; demo AI is labeled",async()=>{
    const s=await action("getState");
    assert.deepEqual(s.projects,[]); assert.deepEqual(s.files,[]); assert.deepEqual(s.chats,[]); assert.equal(s.ai.configured,false);
  });
  await t.test("project create and ownership-scoped ordinary lists",async()=>{project=(await action("createProject",{name:"QA Backend Study"})).id;assert.ok((await action("getState")).projects.some((x:any)=>x.id===project));assert.ok(!(await action("getState",{},second)).projects.some((x:any)=>x.id===project));});
  await t.test("text note upload and data round-trip",async()=>{file=(await action("addFile",{projectId:project,name:"notes.txt",content:"A synthetic note",fileType:"text"})).id;assert.ok((await action("getState")).files.some((x:any)=>x.id===file&&x.content==="A synthetic note"));});
  await t.test("named AI chats are distinct and visible before their first message",async()=>{
    const a=await action("createProjectChat",{projectId:project,title:"  Heap Notes  "});
    const b=await action("createProjectChat",{projectId:project,title:"Heap Notes"});
    assert.notEqual(a.id,b.id);
    const opened=await action("getChat",{chatId:a.id});
    assert.equal(opened.chat.title,"Heap Notes");
    assert.equal(opened.chat.projectId,project);
    assert.deepEqual(opened.messages,[]);
    const state=await action("getState");
    assert.ok(state.chats.some((c:any)=>c.id===a.id&&c.messageCount===0));
    await action("createProjectChat",{projectId:project,title:"   "},mainToken,500);
    await action("createProjectChat",{projectId:project,title:"Wrong project"},second,500);
  });
  await t.test("file analysis reopens and scopes provider context to the selected file",async()=>{
    const sibling=(await action("addFile",{projectId:project,name:"private.txt",content:"UNRELATED_SENTINEL",fileType:"txt"})).id;
    const opened=await action("openFileChat",{fileId:file});
    assert.equal((await action("openFileChat",{fileId:file})).id,opened.id);
    await action("openFileChat",{fileId:file},second,500);
    const openedChat=await action("getChat",{chatId:opened.id});
    assert.equal(openedChat.chat.fileOnly,true); assert.equal(openedChat.chat.fileId,file);
    assert.notEqual((await action("createChat",{projectId:project})).id,opened.id);
    useSyntheticModel=true; process.env.GROQ_API_KEY="twigora-fixture-key"; process.env.AI_PROVIDER="groq";
    let branchId=0;
    try {
      await action("sendMessage",{chatId:opened.id,text:"Make a quiz on the selected file"});
      const context=JSON.stringify(fixtureModelInput);
      assert.match(context,/A synthetic note/); assert.match(context,/file-only chat/); assert.doesNotMatch(context,/UNRELATED_SENTINEL/);
      const response=(await action("getChat",{chatId:opened.id})).messages.find((m:any)=>m.role==="assistant");
      branchId=(await action("openSubChat",{messageId:response.id})).id;
      assert.equal((await action("getChat",{chatId:branchId})).chat.fileId,file);
      await action("sendMessage",{chatId:branchId,text:"Follow up on this file"});
      assert.match(JSON.stringify(fixtureModelInput),/A synthetic note/);
      assert.doesNotMatch(JSON.stringify(fixtureModelInput),/UNRELATED_SENTINEL/);
      const note=(await action("createNote",{projectId:project,title:"Binary Search",content:"Keep this text."})).id;
      await action("openFileChat",{fileId:note},mainToken,500);
      await action("appendReplyToNote",{noteId:note,messageId:response.id,content:"An explicitly saved excerpt."});
      assert.equal((await action("getState")).files.find((f:any)=>f.id===note).content,"Keep this text.\n\nAn explicitly saved excerpt.");
    } finally {
      delete process.env.GROQ_API_KEY; delete process.env.AI_PROVIDER; useSyntheticModel=false;
    }
    await action("deleteFile",{fileId:sibling});
    assert.ok((await action("getChat",{chatId:branchId})).chat);
  });
  await t.test("create main chat and receive labeled demo response",async()=>{chat=(await action("createChat",{projectId:project,firstMessage:"Explain heaps"})).id;const v=await action("getChat",{chatId:chat});assert.equal(v.messages.length,2);assert.match(v.messages[1].content,/Demo/);msg=v.messages[1].id;});
  await t.test("open branch, reuse branch, send follow-up",async()=>{branch=(await action("openSubChat",{messageId:msg})).id;assert.equal((await action("openSubChat",{messageId:msg})).id,branch);await action("sendMessage",{chatId:branch,text:"Explain with an example"});const v=await action("getChat",{chatId:branch});assert.equal(v.chat.parentChatId,chat);assert.equal(v.messages.length,2);});
  await t.test("rename chat and confirm the state",async()=>{await action("renameChat",{chatId:chat,title:"Heap practice"});assert.equal((await action("getChat",{chatId:chat})).chat.title,"Heap practice");});
  await t.test("roadmap: create, reopen equivalent goal, reject ‘nothing’",async()=>{const a=await action("createRoadmap",{goal:"Python",projectId:project});rm=a.id;assert.equal(a.demo,true);assert.equal((await action("createRoadmap",{goal:"python",projectId:project})).status,"existing");await action("createRoadmap",{goal:"nothing"},mainToken,500);});
  await t.test("roadmap lesson emits content and progress round-trips",async()=>{node=(await action("getState")).roadmapNodes.find((r:any)=>r.roadmapId===rm&&r.code==="1.1").id;const a=await action("openRoadmapNode",{nodeId:node});assert.match((await action("getChat",{chatId:a.id})).messages[0].content,/Exercises/);await action("toggleNodeDone",{nodeId:node,done:true});assert.ok((await action("getState")).roadmapNodes.find((r:any)=>r.id===node).done);});
  await t.test("checklist add/rename/toggle/delete",async()=>{goal=(await action("addChecklistItem",{title:"Practice two questions"})).id;await action("renameChecklistItem",{nodeId:goal,title:"Practice three questions"});await action("toggleChecklistItem",{nodeId:goal,done:true});assert.ok((await action("getState")).checklistItems.some((r:any)=>r.id===goal&&r.title==="Practice three questions"&&r.done));await action("deleteChecklistItem",{nodeId:goal});assert.ok(!(await action("getState")).checklistItems.some((r:any)=>r.id===goal));});
  await t.test("quiz returns the promised five questions, labeled as demo",async()=>{const a=await action("createChat",{firstMessage:"Trees",quiz:true});const m=(await action("getChat",{chatId:a.id})).messages[1].content;assert.match(m,/^\x60\x60\x60quiz/);const quiz=JSON.parse(m.split("\n")[1]);assert.equal(quiz.questions.length,5);assert.equal(quiz.demo,true);assert.match(quiz.questions[0].q,/Demo/);});
  await t.test("theme and display language persist to server state",async()=>{await action("savePreferences",{theme:"light",uiLanguage:"hindi"});assert.deepEqual((await action("getState")).prefs,{theme:"light",uiLanguage:"hindi",replyLanguage:"auto",customInstructions:"",plugins:[]});});
  await t.test("Today and This week persist independently and retain their period",async()=>{
    const dailyId=(await action("addChecklistItem",{title:"Read 5 pages",period:"day",timeZone:"Asia/Kolkata"})).id;
    const weeklyId=(await action("addChecklistItem",{title:"Finish heaps revision",period:"week",timeZone:"Asia/Kolkata"})).id;
    let items=(await action("getState")).checklistItems;
    let daily=items.find((r:any)=>r.id===dailyId);
    let weekly=items.find((r:any)=>r.id===weeklyId);
    assert.equal(daily.period,"day");
    assert.equal(weekly.period,"week");
    assert.match(daily.periodDate,/^\d{4}-\d{2}-\d{2}$/);
    assert.equal(new Date(weekly.periodDate+"T00:00:00Z").getUTCDay(),1);
    await action("toggleChecklistItem",{nodeId:dailyId,done:true});
    items=(await action("getState")).checklistItems;
    daily=items.find((r:any)=>r.id===dailyId);
    weekly=items.find((r:any)=>r.id===weeklyId);
    assert.equal(daily.done,true);
    assert.equal(weekly.done,false);
  });
  await t.test("project note edit, isolated chat, preview-text append, original content survives",async()=>{
    const create=await action("createNote",{projectId:project,title:"Heap Notes",content:"Start here: a min heap exposes its smallest element."});
    let s=await action("getState");
    let note=s.files.find((r:any)=>r.id===create.id);
    assert.equal(note.fileType,"note");
    assert.equal(note.projectId,project);
    await action("editNote",{noteId:note.id,title:"Heap Notes",content:note.content+" Remember sift-down.",version:note.noteVersion});
    s=await action("getState");
    note=s.files.find((r:any)=>r.id===create.id);
    assert.match(note.content,/sift-down/);
    const source=note.content;
    const opened=await action("openNoteChat",{noteId:note.id});
    assert.equal((await action("openNoteChat",{noteId:note.id})).id,opened.id);
    // Requests to the model are captured locally; no provider gets a network call.
    useSyntheticModel=true;
    process.env.GROQ_API_KEY="twigora-fixture-key";
    process.env.AI_PROVIDER="groq";
    try {
      await action("sendMessage",{chatId:opened.id,text:"Give an example of sift-down."});
    } finally {
      delete process.env.GROQ_API_KEY;
      delete process.env.AI_PROVIDER;
      useSyntheticModel=false;
    }
    const modelContext=JSON.stringify(fixtureModelInput);
    assert.match(modelContext,/Remember sift-down/);
    assert.doesNotMatch(modelContext,/A synthetic note/);
    const v=await action("getChat",{chatId:opened.id});
    assert.equal(v.chat.noteId,note.id);
    assert.equal(v.chat.noteOnly,true);
    const answer=v.messages.find((m:any)=>m.role==="assistant");
    assert.ok(answer);
    assert.equal((await action("getState")).files.find((r:any)=>r.id===note.id).content,source);
    const editedExcerpt="Example: move the root down until heap order is restored.";
    await action("appendReplyToNote",{noteId:note.id,messageId:answer.id,content:editedExcerpt});
    const after=(await action("getState")).files;
    assert.equal(after.filter((r:any)=>r.id===note.id).length,1);
    const content=after.find((r:any)=>r.id===note.id).content;
    assert.ok(content.startsWith(source));
    assert.ok(content.endsWith(editedExcerpt));
  });
  await t.test("chat requests Roman Hindi and retries Devanagari without changing English replies", async () => {
    useSyntheticModel = true;
    process.env.GROQ_API_KEY = "twigora-fixture-key";
    async function check(question:string, responses:string[], expected:string) {
      modelSystems.length = 0;
      plannedModelReplies = [...responses];
      const created = await action("createChat",{firstMessage:question});
      const saved = await action("getChat",{chatId:created.id});
      assert.equal(saved.messages.find((m:any)=>m.role==="assistant").content, expected);
      assert.equal(plannedModelReplies.length,0);
      assert.match(modelSystems[0],/Hindi in Latin/);
      if (responses.length > 1) assert.match(modelSystems[1],/Do not use Devanagari characters in prose/);
    }
    try {
      await check("kya haal", ["नमस्ते! मैं ठीक हूँ।","Main badhiya hoon, tum batao?"], "Main badhiya hoon, tum batao?");
      await check("Explain binary search", ["Binary search halves a sorted search range."], "Binary search halves a sorted search range.");
      await check("Reply in Devanagari: say hello", ["नमस्ते!"], "नमस्ते!");
    } finally {
      plannedModelReplies = null;
      delete process.env.GROQ_API_KEY;
      useSyntheticModel = false;
    }
  });
  await t.test("roadmap retries an incomplete outline and links English subtopics in numeric order", async () => {
    useSyntheticModel = true;
    process.env.GROQ_API_KEY = "twigora-fixture-key";
    const flat = ["Foundations", "Data modeling", "SQL practice", "Indexes"].map((title,i)=> `${i+1} | ${title} | An introductory topic`).join("\n");
    const complete = ["03.02 | Query tuning | Compare execution plans", "01.01 | Database purpose | Understand what a database stores",
      "02.02 | Relationships | Model one-to-many relationships", "01 | Foundations | Learn database fundamentals",
      "02 | Relational modeling | Model real-world data", "03 | SQL | Write and improve SQL queries",
      "01.02 | Database engines | Compare relational and non-relational engines",
      "02.01 | Keys | Choose primary and foreign keys", "03.01 | SELECT | Retrieve and filter records"].join("\n");
    try {
      modelSystems.length = 0;
      plannedModelReplies = [flat, complete];
      const db = await action("createRoadmap", {goal:"db", projectId:project});
      assert.equal(db.demo,false);
      assert.equal(plannedModelReplies.length,0);
      assert.match(modelSystems[0],/clear English only/);
      assert.match(modelSystems[1],/every topic has at least two/);
      const nodes = (await action("getState")).roadmapNodes.filter((node:any)=>node.roadmapId===db.id);
      assert.deepEqual(nodes.map((n:any)=>n.code),["1","1.1","1.2","2","2.1","2.2","3","3.1","3.2"]);
      for (const root of nodes.filter((n:any)=>!n.code.includes("."))) {
        assert.equal(nodes.filter((n:any)=>n.parentNodeId===root.id).length,2);
      }
      const lesson = "A database organizes information so you can find and update it. Exercises: describe one database you use.";
      plannedModelReplies = ["डेटाबेस परिचय", lesson];
      const opened = await action("openRoadmapNode", {nodeId:nodes[1].id});
      assert.equal((await action("getChat", {chatId:opened.id})).messages[0].content, lesson);
      plannedModelReplies = [flat, flat];
      const fallback = await action("createRoadmap", {goal:"Kafka essentials", projectId:project});
      assert.equal(fallback.demo,true);
      const fallbackNodes = (await action("getState")).roadmapNodes.filter((node:any)=>node.roadmapId===fallback.id);
      assert.ok(fallbackNodes.some((n:any)=>n.parentNodeId!=null));
    } finally {
      plannedModelReplies = null;
      delete process.env.GROQ_API_KEY;
      useSyntheticModel = false;
    }
  });
  await t.test("pin, archive, custom instructions, attachment, regenerate and export",async()=>{
    await action("updateChatFlags",{chatId:chat,pinned:true});
    let row=(await action("getState")).chats.find((c:any)=>c.id===chat);
    assert.equal(row.pinned,true); assert.equal(row.archived,false);
    await action("updateChatFlags",{chatId:chat,archived:true});
    row=(await action("getState")).chats.find((c:any)=>c.id===chat);
    assert.equal(row.archived,true); assert.equal(row.pinned,false);
    await action("updateChatFlags",{chatId:chat,archived:false});
    await action("savePreferences",{customInstructions:"Always explain in simple Hinglish with one example."});
    assert.equal((await action("getState")).prefs.customInstructions,"Always explain in simple Hinglish with one example.");
    await action("savePreferences",{plugins:["exam-coach","not-a-plugin","exam-coach"]});
    assert.deepEqual((await action("getState")).prefs.plugins,["exam-coach"]);
    const attached=await action("createChat",{firstMessage:"Summarise this",attachments:[{name:"notes.txt",fileType:"txt",content:"Photosynthesis converts light into chemical energy."}]});
    const attachedChat=await action("getChat",{chatId:attached.id});
    assert.match(attachedChat.messages[0].content,/\[Attached file: notes\.txt\]/);
    assert.match(attachedChat.messages[1].content,/Photosynthesis/);
    const before=(await action("getChat",{chatId:attached.id})).messages.length;
    const regen=await action("regenerateReply",{chatId:attached.id});
    assert.equal(regen.messages.length,1);
    assert.equal((await action("getChat",{chatId:attached.id})).messages.length,before+1);
    const exported=await action("exportData");
    assert.equal(exported.format,"twigora-export-v1");
    assert.ok(exported.chats.some((c:any)=>c.id===attached.id));
    assert.doesNotMatch(JSON.stringify(exported),/api_key|GROQ_API_KEY/);
    await action("deleteAccount",{confirmation:"no"},mainToken,500);
  });
  await t.test("file, roadmap, chat and project deletes round-trip",async()=>{await action("deleteFile",{fileId:file});await action("deleteRoadmap",{roadmapId:rm});await action("deleteChat",{chatId:chat});await action("deleteProject",{projectId:project});const s=await action("getState");assert.ok(!s.files.some((r:any)=>r.id===file)&&!s.roadmaps.some((r:any)=>r.id===rm)&&!s.chats.some((r:any)=>r.id===chat)&&!s.projects.some((r:any)=>r.id===project));});
  await t.test("deleting the last project does not recreate samples; normal chats need no project",async()=>{
    const s=await action("getState"); assert.equal(s.projects.length,0);
    const free=await action("createChat",{firstMessage:"Quick question about heaps"});
    assert.equal((await action("getChat",{chatId:free.id})).chat.projectId,null);
  });
  await t.test("delete account removes only that account",async()=>{
    await action("deleteAccount",{confirmation:"DELETE"},second);
    await action("getState",{},second,401);
    assert.ok((await action("getState")).chats.length > 0);
  });
});
