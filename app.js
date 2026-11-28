'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const api = window.AquaAPI, shared = !!api?.configured(), PRICE = 119;
const store = {get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v);return true}catch{return false}}};
let lang = store.get('aquabeat-language') === 'en' ? 'en' : 'lt';
let theme = store.get('aquabeat-theme-v2') === 'light' ? 'light' : 'dark';
const L = (lt,en) => lang==='lt'?lt:en;
const locale = () => lang==='lt'?'lt-LT':'en-GB';
const money = n => new Intl.NumberFormat(locale(),{style:'currency',currency:'EUR',maximumFractionDigits:2,minimumFractionDigits:0}).format(n);
const colors = {black:['Juoda','Black'],white:['Balta','White'],sand:['Smėlio','Sand']};
const activeColor = () => $('input[name=color]:checked').value;
const colorName = key => colors[key][lang==='lt'?0:1];
const el = (tag,text) => {const node=document.createElement(tag);node.textContent=text;return node};
let reviewState=[], reviewError=false, reviewLoading=false, reviewMsg=null, orderResult=null, reviewRequest=null, orderStage=1;
function applyTheme(){document.documentElement.dataset.theme=theme;$('#themeBtn').textContent=theme==='dark'?L('Šviesi','Light'):L('Tamsi','Dark');$('#themeBtn').setAttribute('aria-pressed',String(theme==='dark'));$('meta[name=theme-color]').content=theme==='dark'?'#061922':'#f7f9f6';store.set('aquabeat-theme-v2',theme)}
function applyLanguage(){
 document.documentElement.lang=lang; document.title=L('AquaBeat Dive AI · Ausinės plaukimui','AquaBeat Dive AI · Swimming headphones');
 $$('[data-en]').forEach(n=>n.textContent=n.dataset[lang]);
 $('#langBtn').textContent=lang==='lt'?'EN':'LT';$('#langBtn').setAttribute('aria-label',L('Switch to English','Switch to Lithuanian'));
 $('.nav nav').setAttribute('aria-label',L('Pagrindinis meniu','Main navigation'));$('.nav .brand').setAttribute('aria-label',L('AquaBeat, pradžia','AquaBeat, home'));
 $('.heroimg').alt=L('Juodos „AquaBeat Dive AI“ ausinės po vandeniu','Black AquaBeat Dive AI headphones underwater');$('.swimpic img').alt=L('Plaukikas su „AquaBeat Dive AI“ koncepcijos ausinėmis','Swimmer wearing the AquaBeat Dive AI concept headset');$('.casepic img').alt='PowerDock';$('#order').setAttribute('aria-label',L('Užsakymas','Order'));
 $('#reviewform textarea').placeholder=L('Kas praverstų tavo treniruotėje?','What would help in your training?');$$('.close').forEach(n=>n.setAttribute('aria-label',L('Uždaryti','Close')));$('#quantity').setAttribute('aria-label',L('Kiekis','Quantity'));
 $$('input[name=color]').forEach(i=>{i.setAttribute('aria-label',colorName(i.value));i.parentElement.title=colorName(i.value)});
 $$('input[name=stars]').forEach(i=>i.setAttribute('aria-label',i.value+L(' iš 5',' out of 5')));
 updateColor();updateTotals();renderReviews();renderReviewMessage();renderOrder();applyTheme();store.set('aquabeat-language',lang);
}
$('#langBtn').addEventListener('click',()=>{lang=lang==='lt'?'en':'lt';applyLanguage()});
$('#themeBtn').addEventListener('click',()=>{theme=theme==='dark'?'light':'dark';applyTheme()});
function updateColor(){let c=activeColor();$('#colorname').textContent=colorName(c);$('#productimg').src='assets/'+c+'.webp';$('#productimg').alt='AquaBeat Dive AI · '+colorName(c);$('#selected').textContent='Dive AI · '+colorName(c)}
$$('[name=color]').forEach(i=>i.addEventListener('change',updateColor));
const motion=matchMedia('(prefers-reduced-motion: no-preference) and (min-width: 781px)');let queued=false;function shiftWater(){queued=false;$('.hero').style.setProperty('--shift',motion.matches?Math.min(38,scrollY*.13)+'px':'0px')};window.addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(shiftWater)}},{passive:true});shiftWater();
const reviewForm=$('#reviewform');
for(let i=1;i<=5;i++){const label=el('label',''),input=el('input','');input.type='radio';input.name='stars';input.value=i;input.required=true;input.addEventListener('change',()=>renderStars(i));const star=el('span','★');star.setAttribute('aria-hidden','true');label.append(input,star);$('#stars').append(label)}
function renderStars(value){$$('#stars span').forEach((n,i)=>n.classList.toggle('lit',i<value))}
const validReview=r=>r&&typeof r.name==='string'&&typeof r.text==='string'&&Number.isInteger(Number(r.stars))&&Number(r.stars)>=1&&Number(r.stars)<=5;
function readLocal(){try{const rows=JSON.parse(store.get('aquabeat-reviews-v2')||'[]');return Array.isArray(rows)?rows.filter(validReview):[]}catch{return []}}
function reviewNode(r,sample=false){const a=el('article','');a.className='review';const stars=el('span','★'.repeat(Number(r.stars))+'☆'.repeat(5-Number(r.stars)));stars.setAttribute('aria-label',r.stars+L(' iš 5',' out of 5'));a.append(el('b',r.name),stars,el('p',r.text));if(!sample){const date=new Date(r.date);if(!isNaN(date))a.append(el('time',date.toLocaleDateString(locale())))}return a}
const reviewDate=r=>Date.parse(r.date)||0;
function sortedReviews(mode='new'){return reviewState.filter(validReview).slice().sort((a,b)=>{if(mode==='old')return reviewDate(a)-reviewDate(b);if(mode==='high')return Number(b.stars)-Number(a.stars)||reviewDate(b)-reviewDate(a);if(mode==='low')return Number(a.stars)-Number(b.stars)||reviewDate(b)-reviewDate(a);return reviewDate(b)-reviewDate(a)})}
function renderAllReviews(){const rows=sortedReviews($('#reviewSort').value);$('#allReviewStatus').textContent=$('#reviewStatus').textContent;$('#allReviewList').replaceChildren(...rows.map(r=>reviewNode(r)));if(!rows.length&&!reviewLoading&&!reviewError)$('#allReviewList').append(el('p',L('Kol kas atsiliepimų nėra.','No reviews yet.')));}
$('#allReviews').addEventListener('click',()=>{renderAllReviews();$('#reviewsDialog').showModal();$('#closeReviews').focus()});
$('#closeReviews').addEventListener('click',()=>$('#reviewsDialog').close());
$('#reviewsDialog').addEventListener('close',()=>$('#allReviews').focus({preventScroll:true}));
$('#reviewSort').addEventListener('change',renderAllReviews);
function renderReviews(){const status=$('#reviewStatus'),list=$('#reviewlist');list.replaceChildren();let rows=sortedReviews();
 if(reviewError)status.textContent=L('Nepavyko įkelti bendrų atsiliepimų. Bandyk dar kartą.','Could not load shared reviews. Try again.');
 else if(reviewLoading)status.textContent=L('Įkeliama…','Loading…');
 else if(rows.length){const avg=rows.reduce((s,r)=>s+Number(r.stars),0)/rows.length;status.textContent=L(`Vidurkis: ${avg.toLocaleString(locale(),{maximumFractionDigits:1})} / 5 · Įvertinimų: ${rows.length}`,`Average: ${avg.toLocaleString(locale(),{maximumFractionDigits:1})} / 5 · Ratings: ${rows.length}`)}
 else status.textContent=L('Kol kas atsiliepimų nėra. Būk pirmas!','No reviews yet. Be the first!');
 rows.slice(0,3).forEach(r=>list.append(reviewNode(r)));
 $('#allReviews').textContent=L(`Visi atsiliepimai (${rows.length})`,`All reviews (${rows.length})`);renderAllReviews();
 $('#samplelist').replaceChildren(...[
 {name:'SwimWave25',stars:5,text:L('Norėčiau išbandyti trumpas tempo užuominas be telefono.','I would like to try short pace cues without a phone.')},
 {name:'BalticSwimmer',stars:4,text:L('Patinka keičiamos dalys ir galimybė remontuoti ausines.','I like the replaceable parts and the option to repair the headphones.')}
 ].map(r=>reviewNode(r,true)));
 $('.review-examples').hidden=rows.length>0;
}
async function loadReviews(){reviewLoading=true;reviewError=false;$('#refresh').disabled=true;renderReviews();try{reviewState=shared?(await api.listReviews()).reviews.filter(validReview):readLocal()}catch{reviewError=true}finally{reviewLoading=false;$('#refresh').disabled=false;renderReviews()}}
function renderReviewMessage(){const dict={invalid:['Įrašyk vardą, įvertinimą ir bent 5 ženklų atsiliepimą.','Enter a name, rating and at least 5 characters.'],sending:['Pateikiama…','Submitting…'],local:['Ačiū už atsiliepimą!','Thank you for your feedback!'],shared:['Ačiū! Atsiliepimas paskelbtas.','Thank you! Your review is published.'],failure:['Nepavyko išsaugoti atsiliepimo. Bandyk dar kartą.','Could not save your review. Try again.']};$('#reviewmsg').textContent=reviewMsg?L(...dict[reviewMsg]):''}
$('#refresh').addEventListener('click',loadReviews);if(shared){setInterval(()=>{if(!document.hidden&&!reviewLoading)loadReviews()},45000);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!reviewLoading)loadReviews()})}window.addEventListener('storage',e=>{if(!shared&&e.key==='aquabeat-reviews-v2')loadReviews()});
reviewForm.addEventListener('submit',async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(reviewForm));f.name=f.name.trim();f.text=f.text.trim();f.stars=Number(f.stars);if(!validReview(f)||!f.name||f.text.length<5){reviewMsg='invalid';renderReviewMessage();return}const btn=reviewForm.querySelector('button');btn.disabled=true;reviewMsg='sending';renderReviewMessage();try{if(shared){const key=JSON.stringify(f);if(!reviewRequest||reviewRequest.key!==key)reviewRequest={key,id:api.newId()};await api.submitReview({...f,id:reviewRequest.id});reviewMsg='shared'}else{const rows=readLocal();rows.unshift({...f,date:new Date().toISOString()});if(!store.set('aquabeat-reviews-v2',JSON.stringify(rows)))throw Error('Storage unavailable');reviewMsg='local'}reviewRequest=null;reviewForm.reset();renderStars(0);await loadReviews()}catch{reviewMsg='failure'}finally{btn.disabled=false;renderReviewMessage()}});
// Checkout is always a local simulation, even if the shared review service is configured.
const dialog=$('#order'),quantity=$('#quantity'),orderForm=$('#orderform'),contactForm=$('#contactform');
for(let i=1;i<=10;i++)quantity.add(new Option(i,i));
function updateTotals(){const total=money(PRICE*Number(quantity.value||1));$('#total').textContent=total;$('#total2').textContent=total}
quantity.addEventListener('change',updateTotals);
function renderOrder(){ $('#orderintro').textContent=L('Pasirink mokėjimo būdą.','Choose your preferred payment method.');if(orderResult){$('#successTitle').textContent=L('Ačiū už užsakymą!','Thank you for your order!');$('#successBody').textContent=L(`Užsakymas ${orderResult.ref} · ${colorName(orderResult.color)} · ${orderResult.qty} vnt. · ${money(orderResult.total)}. Jūsų bandomasis užsakymas priimtas ir užregistruotas.`,`Order ${orderResult.ref} · ${colorName(orderResult.color)} · ${orderResult.qty} item(s) · ${money(orderResult.total)}. Your test order has been received and registered.`)}}
function showStage(n){orderStage=n;$('#ordercontent').hidden=n===4;$('#success').hidden=n!==4;$('#orderstep1').hidden=n!==1;contactForm.hidden=n!==2;orderForm.hidden=n!==3;renderOrder()}
$('#buy').addEventListener('click',()=>{quantity.value='1';contactForm.reset();orderForm.reset();orderResult=null;updateColor();updateTotals();showStage(1);if(!dialog.open)dialog.showModal()});
$('#nextOrder').addEventListener('click',()=>{showStage(2);$('#firstName').focus()});
$('#backContact').addEventListener('click',()=>{showStage(1);$('#nextOrder').focus()});
$('#backOrder').addEventListener('click',()=>{showStage(2);$('#firstName').focus()});
contactForm.addEventListener('submit',e=>{e.preventDefault();for(const id of ['firstName','lastName','contactEmail']){const field=$('#'+id);field.value=field.value.trim();if(!field.reportValidity())return;}showStage(3);$('input[name=payment]:checked').focus()});
$('#order .close').addEventListener('click',()=>dialog.close());$('#done').addEventListener('click',()=>dialog.close());
dialog.addEventListener('close',()=>{contactForm.reset();orderForm.reset();$('#buy').focus({preventScroll:true})});
orderForm.addEventListener('submit',e=>{e.preventDefault();const qty=Number(quantity.value);orderResult={ref:'AB-'+api.newId().slice(0,8).toUpperCase(),color:activeColor(),qty,total:qty*PRICE,payment:$('input[name=payment]:checked').value};store.set('aquabeat-last-order',JSON.stringify(orderResult));contactForm.reset();showStage(4);$('#done').focus()});
applyLanguage();loadReviews();
