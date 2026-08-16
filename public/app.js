const products = [
  {id:"spotify",name:"Spotify Premium",price:12.90,category:"music",description:"Música sem anúncios • 30 dias",image:"/assets/spotify.svg"},
  {id:"youtube",name:"YouTube Premium",price:9.90,category:"stream",description:"YouTube + Music • 30 dias",image:"/assets/youtube.svg"},
  {id:"netflix",name:"Netflix",price:9.90,category:"stream",description:"Entretenimento • 30 dias",image:"/assets/netflix.svg"},
  {id:"gamepass",name:"Game Pass Ultimate",price:14.90,category:"games",description:"Jogos e benefícios • 30 dias",image:"/assets/gamepass.svg"},
  {id:"prime",name:"Prime Video",price:9.90,category:"stream",description:"Filmes e séries • 30 dias",image:"/assets/prime.svg"},
  {id:"crunchyroll",name:"Crunchyroll Premium",price:8.90,category:"stream",description:"Animes sem anúncios • 30 dias",image:"/assets/crunchyroll.svg"}
];

let cart = JSON.parse(localStorage.getItem("streamhub_cart") || "[]");
const grid = document.getElementById("productGrid");
const cartPanel = document.getElementById("cart");
const overlay = document.getElementById("overlay");
const toast = document.getElementById("toast");

const brl = n => n.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});

function renderProducts(filter="all"){
  grid.innerHTML = products.filter(p=>filter==="all"||p.category===filter).map(p=>`
    <article class="product">
      <div class="product-image"><img src="${p.image}" alt="${p.name}"><span class="badge">30 DIAS</span></div>
      <div class="product-body">
        <h3>${p.name}</h3><p>${p.description}</p>
        <div class="product-bottom">
          <div class="product-price"><small>A PARTIR DE</small><strong>${brl(p.price)}</strong></div>
          <button class="add" onclick="addToCart('${p.id}')">+ Adicionar</button>
        </div>
      </div>
    </article>`).join("");
}

function addToCart(id){
  const item = cart.find(i=>i.id===id);
  if(item) item.qty += 1; else cart.push({id,qty:1});
  save(); showToast(); renderCart();
}
function removeItem(id){ cart = cart.filter(i=>i.id!==id); save(); renderCart(); }
function save(){ localStorage.setItem("streamhub_cart",JSON.stringify(cart)); }
function showToast(){ toast.classList.add("show"); setTimeout(()=>toast.classList.remove("show"),1600); }

function renderCart(){
  const box = document.getElementById("cartItems");
  const empty = document.getElementById("cartEmpty");
  const count = cart.reduce((s,i)=>s+i.qty,0);
  document.getElementById("cartCount").textContent=count;
  if(!cart.length){ box.innerHTML=""; empty.style.display="flex"; }
  else{
    empty.style.display="none";
    box.innerHTML=cart.map(i=>{
      const p=products.find(x=>x.id===i.id);
      return `<div class="cart-item"><img src="${p.image}"><div><b>${p.name}</b><span>${i.qty} × ${brl(p.price)}</span></div><button class="remove" onclick="removeItem('${p.id}')">×</button></div>`;
    }).join("");
  }
  const total=cart.reduce((s,i)=>{const p=products.find(x=>x.id===i.id);return s+p.price*i.qty},0);
  document.getElementById("cartTotal").textContent=brl(total);
  document.getElementById("checkoutBtn").disabled=!cart.length;
}
function openCart(){cartPanel.classList.add("open");overlay.classList.add("open")}
function closeCart(){cartPanel.classList.remove("open");overlay.classList.remove("open")}
document.getElementById("openCart").onclick=openCart;
document.getElementById("heroCart").onclick=openCart;
document.getElementById("closeCart").onclick=closeCart;
overlay.onclick=closeCart;

document.querySelectorAll(".filters button").forEach(b=>b.onclick=()=>{
  document.querySelectorAll(".filters button").forEach(x=>x.classList.remove("active"));
  b.classList.add("active"); renderProducts(b.dataset.filter);
});

document.getElementById("checkoutBtn").onclick=async()=>{
  const btn=document.getElementById("checkoutBtn");
  const old=btn.textContent; btn.disabled=true; btn.textContent="Criando pagamento...";
  try{
    const res=await fetch("/api/checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({items:cart})});
    const data=await res.json();
    if(!res.ok) throw new Error(data.error||"Não foi possível iniciar o pagamento.");
    window.location.href=data.checkout_url;
  }catch(e){
    alert(e.message+"\n\nSe você acabou de baixar o projeto, configure MERCADOPAGO_ACCESS_TOKEN no arquivo .env.");
    btn.disabled=false; btn.textContent=old;
  }
};
renderProducts(); renderCart();