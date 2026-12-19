const $=id=>document.getElementById(id);
let coins=0,stars=0,level=1,step=0,baked=false,free=false,timer=null;
let selected={sauce:null,cheese:null,toppings:[]};
const orders=[
 {name:'Pepperoni Party',customer:'Mia',avatar:'👧🏻',sauce:'Tomato',cheese:'Mozzarella',toppings:['Pepperoni']},
 {name:'Garden Rainbow',customer:'Leo',avatar:'👦🏻',sauce:'Tomato',cheese:'Mozzarella',toppings:['Mushroom','Bell pepper','Olive']},
 {name:'Cheesy Dream',customer:'Luna',avatar:'👩🏽',sauce:'Cream',cheese:'Cheddar',toppings:['Onion','Basil']},
 {name:'Tropical Treat',customer:'Noah',avatar:'🧒🏽',sauce:'Tomato',cheese:'Mozzarella',toppings:['Pineapple','Bell pepper']}
];
let orderIndex=0,order=orders[0];
const steps=[
 {title:'Choose your sauce',hint:'Pick one yummy sauce',key:'sauce',items:[['🍅','Tomato'],['🥛','Cream'],['🌶️','Spicy']]},
 {title:'Add your cheese',hint:'Choose one cheese',key:'cheese',items:[['🧀','Mozzarella'],['🥛','Ricotta'],['🧀','Cheddar']]},
 {title:'Add tasty toppings',hint:'Pick one or more',key:'toppings',items:[['🍕','Pepperoni'],['🍄','Mushroom'],['🫑','Bell pepper'],['🫒','Olive'],['🥓','Bacon'],['🍍','Pineapple'],['🧅','Onion'],['🌿','Basil']]},
 {title:'Ready to bake!',hint:'Your pizza is looking good',key:'finish',items:[['🔥','Oven time'],['🍕','Bake it'],['✨','Serve it']]}
];
const toppingEmoji={'Pepperoni':'🍕','Mushroom':'🍄','Bell pepper':'🫑','Olive':'🫒','Bacon':'🥓','Pineapple':'🍍','Onion':'🧅','Basil':'🌿'};
function screen(id){['home','game','result'].forEach(x=>$(x).classList.toggle('hidden',x!==id))}
function say(msg){$('toast').textContent=msg;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),1900)}
function stats(){$('coins').textContent=coins;$('stars').textContent=stars;$('level').textContent=level}
function showOrder(){order=orders[orderIndex%orders.length];$('customer').textContent=order.customer;$('avatar').textContent=order.avatar;$('orderName').textContent=order.name;$('orderDesc').textContent=[order.sauce,order.cheese,...order.toppings].join(' · ')}
function reset(){selected={sauce:null,cheese:null,toppings:[]};step=0;baked=false;if(timer)clearInterval(timer);timer=null;$('sauceLayer').style.opacity=0;$('cheeseLayer').style.opacity=0;$('toppings').textContent='';$('progress').style.width='0';$('ovenStatus').textContent='Waiting for your pizza...';$('bake').disabled=true;$('bake').textContent='🔥 BAKE PIZZA';$('caption').textContent='Your dough is ready!'}
function render(){const s=steps[step];$('step').textContent=`STEP ${step+1} / 4`;$('chooseTitle').textContent=s.title;$('chooseHint').textContent=s.hint;$('choices').innerHTML='';$('next').textContent=step===3?'Serve pizza! ✨':'Next step ➜';s.items.forEach(([emoji,label])=>{let b=document.createElement('button');b.className='choice';b.innerHTML=`<span>${emoji}</span>${label}`;b.onclick=()=>pick(label,b);$('choices').appendChild(b)});$('next').disabled=step===3?!baked:step===2?!selected.toppings.length:!selected[s.key];if(step===3)$('bake').disabled=false}
function pick(label,button){let key=steps[step].key;if(key==='sauce'||key==='cheese'){selected[key]=label;[...$('choices').children].forEach(x=>x.classList.remove('selected'));button.classList.add('selected');$(key==='sauce'?'sauceLayer':'cheeseLayer').style.opacity=1}else if(key==='toppings'){let i=selected.toppings.indexOf(label);if(i>=0){selected.toppings.splice(i,1);button.classList.remove('selected')}else{selected.toppings.push(label);button.classList.add('selected')}$('toppings').textContent=selected.toppings.map(x=>toppingEmoji[x]).join(' ');$('next').disabled=!selected.toppings.length;return}$('next').disabled=false}
function bakePizza(){if(timer)return;baked=false;$('bake').disabled=true;$('ovenStatus').textContent='Baking... yummy!';$('tip').textContent='The oven is working. Wait for the progress bar to fill up!';let n=0;timer=setInterval(()=>{n++;$('progress').style.width=(n*20)+'%';if(n>=5){clearInterval(timer);timer=null;baked=true;$('ovenStatus').textContent='✨ Perfectly baked!';$('bake').disabled=false;$('bake').textContent='✓ PIZZA READY';$('next').disabled=false;$('caption').textContent='Hot and fresh from the oven!';say('Ding! Your pizza is ready! 🍕')}},650)}
function finish(){let good=free||(selected.sauce===order.sauce&&selected.cheese===order.cheese&&selected.toppings.length===order.toppings.length&&order.toppings.every(x=>selected.toppings.includes(x)));let reward=good?30:15;coins+=reward;stars+=good?5:2;level=Math.min(10,1+Math.floor(stars/10));stats();$('earned').textContent=reward;$('rating').textContent=good?'5':'3';$('resultTitle').textContent=good?'Amazing job, Chef!':'Nice try, Chef!';$('resultText').textContent=good?'Your pizza is a perfect match. The customer is super happy!':'Your pizza is served! Match the order next time to earn all five stars.';$('resultPizza').textContent='🍕';screen('result');orderIndex++}
function start(){free=false;showOrder();reset();render();$('customerMode').classList.add('active');$('freeMode').classList.remove('active');$('tip').textContent="Follow the customer's order to earn more stars!";screen('game')}
$('play').onclick=start;$('menu').onclick=()=>screen('home');$('accept').onclick=()=>say('Order accepted! Let’s make it!');$('reset').onclick=()=>{reset();render();say('Fresh dough, fresh start!')};
$('customerMode').onclick=()=>{free=false;$('customerMode').classList.add('active');$('freeMode').classList.remove('active');showOrder();say('Customer mode selected!')};
$('freeMode').onclick=()=>{free=true;$('customerMode').classList.remove('active');$('freeMode').classList.add('active');$('customer').textContent='Chef You';$('avatar').textContent='🧑🏻‍🍳';$('orderName').textContent='Your own creation';$('orderDesc').textContent='Choose any sauce, cheese and toppings';$('tip').textContent='There are no rules here. Make your dream pizza!';say('Free cooking mode! Have fun!')};
$('next').onclick=()=>{if(step<2){step++;render()}else if(step===2){step=3;render();$('bake').disabled=false}else if(baked)finish()};
$('bake').onclick=()=>{if(step!==3){say('Finish choosing your ingredients first!');return}if(!baked)bakePizza();else say('Pizza is ready to serve!')};
$('again').onclick=()=>{free=false;showOrder();reset();render();$('customerMode').classList.add('active');$('freeMode').classList.remove('active');screen('game')};$('back').onclick=()=>screen('home');stats();
