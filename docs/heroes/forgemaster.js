const forgemaster=(()=>{
  const id=22;
  const symbols=['Pick','Pick','Pick','Forge','Forge','Anvil'];
  const board={name:'Forgemaster',symbols,defence:'Masterwork',abilities:[
    {name:'Pick Axe',symbols:{Pick:3},damage:c=>c.Pick+2,forgeCpMatch:4,text:'3–5 Picks · deal 5 / 6 / 7 damage. Four matching numbers gain 1 CP.'},
    {name:'Furnace',symbols:{Forge:4},damage:()=>5,effect:'forgeFurnace',effectCount:1,text:'4 Forges · deal 5 damage plus the value of one die.'},
    {name:'Armored Up',straight:4,damage:()=>7,armorBonus:true,text:'Small straight · If you have 2 Armor, add 2 damage. Deal 7 damage.'},
    {name:'Armored Up (large straight)',upgradeSlot:'Armored Up',straight:5,damage:()=>10,armorBonus:true,text:'Large straight · If you have 2 Armor, add 2 damage. Deal 10 damage.'},
    {name:'Smelting Time',symbols:{Anvil:4},damage:()=>9,draw:1,type:'undefendable',text:'4 Anvils · draw 1 and deal 9 undefendable damage.'},
    {name:'A Good Haul',symbols:{Pick:1,Forge:1,Anvil:2},damage:()=>8,mineAll:true,text:'Pick + Forge + 2 Anvils · Mine, with the option to reveal all Ore, then deal 8 damage.'},
    {name:'Final Touches!',symbols:{Anvil:5},damage:()=>14,oreSearch:true,type:'ultimate',text:'5 Anvils · search the deck for an Ore to put on the Forge, shuffle and deal 14 Ultimate damage.'}
  ]};
  const materials=['gold','diamond','ultimanium'];
  const oreType=card=>card>=19&&card<=34?materials[card<=27?0:card<=33?1:2]:null;
  const materialName=material=>material[0].toUpperCase()+material.slice(1);
  const armorName=(slot,tier)=>`${materialName(materials[tier-1])} ${slot==='helm'?'Helmet':'Shield'}`;
  const cards=Array.from({length:16},(_,i)=>[`${materialName(oreType(19+i))} Ore`,0,'ore']).concat([['Mine Time!',0,'main']]);
  function beginMine(s,seat,all=false){
    const deck=s.players[seat].deck;
    s.forgeTask={seat,all,kind:'mine',resume:s.stage,cards:deck.slice(-3).reverse()};
    s.stage='forgeMine';
  }
  function craftOptions(p){
    return ['helm','shield'].flatMap(slot=>{
      const tier=p.armor[slot]+1, material=materials[tier-1], count=tier===3?1:2;
      const ids=p.forgeOre.filter(card=>oreType(card)===material).slice(0,count);
      return material&&ids.length===count?[{kind:'craft',slot,tier,ids,label:`Craft ${armorName(slot,tier)}`}]:[];
    });
  }
  function choices(s,seat){
    const p=s.players[seat];
    if(!p.forgeOre||p.resurrected||['discard','finished','nyraDamage','forgeSearch'].includes(s.stage)||s.forgeTask||s.retry||
       s.response&&s.response.seat!==seat||seat!==s.active&&attackLocked(s))return [];
    const options=[];
    const ctx=rollContext(s), dice=diceOwnedBy(ctx,seat,s);
    if(p.cp>=3&&p.minesDrawTurn!==s.turn&&hasCardsToDraw(s,seat)){
      options.push({kind:'draw',label:'Spend 3 CP · draw 1 card'});
    }
    if(seat===s.active&&isMain(s)&&!s.cardRoll&&!s.mainAction&&!s.mainChoice){
      for(const card of materials.map(material=>p.hand.find(id=>oreType(id)===material)).filter(Boolean))options.push({kind:'deposit',card,label:`Put ${materialName(oreType(card))} Ore on the Forge`});
      options.push(...craftOptions(p));
    }
    for(const card of materials.map(material=>p.forgeOre.find(card=>oreType(card)===material)).filter(Boolean)){
      const ore=oreType(card), label=`Scrap ${materialName(ore)} Ore`;
      if(ore==='gold')options.push({kind:'heal',card,label:label+' · heal 1'});
      if(ore!=='ultimanium')options.push({kind:'cp',card,label:label+' · gain 1 CP'});
      if(ore==='ultimanium')options.push({kind:'oreDraw',card,label:label+' · draw 2 cards'});
      if(ore!=='gold'&&!attackLocked(s))dice.forEach((value,index)=>{
        if(ore==='diamond'||value!==6)options.push({kind:ore==='diamond'?'reroll':'six',card,index,label:`${label} · ${ore==='diamond'?'reroll':'set to 6'} die ${index+1} (${value})`});
      });
    }
    return options;
  }
  function eligibleArmor(s){
    const hit=s.pending, {armor}=s.players[1-s.active];
    if(!armor||!hit?.attack||hit.stun||hit.ultimate||attackLocked(s)||hit.parlayBlocked||hit.armorResolved)return [];
    const normal=!hit.undefendable&&!hit.pure;
    return [normal&&armor.helm?'helm':null,(normal&&armor.shield||armor.shield===3)?'shield':null].filter(Boolean);
  }
  const armorNames=['helm','shield'].flatMap(slot=>materials.map((_,i)=>armorName(slot,i+1)));
  function armorChoices(s,masterwork=false){
    const hit=s.pending, armor=s.players[1-s.active].armor, slots=eligibleArmor(s);
    const limit=masterwork?hit.armorDoubleLimit??0:0;
    const choices=[];
    // One choice commits both activation and doubling, including ordinary
    // activation of the other piece on a 4/5. All legal lesser choices remain
    // available, but the maximal options are shown first.
    const states=slot=>slots.includes(slot)?(masterwork?[0,1,2]:[0,1]):[0];
    for(const helm of states('helm'))for(const shield of states('shield')){
      const values={helm,shield},active=slots.filter(slot=>values[slot]>0);
      const doubled=masterwork?active.filter(slot=>values[slot]===2):active.filter(slot=>hit.doubledArmor?.includes(slot));
      if(masterwork&&doubled.length>limit)continue;
      // A Forge requires one doubled piece if both are activated; activating
      // only the other piece normally was possible by not activating the
      // doubled piece. Anvil may double zero, one or both.
      if(masterwork&&limit===1&&active.length&&doubled.length===0&&active.length===slots.length)continue;
      const damage=active.includes('helm')?armor.helm*(doubled.includes('helm')?2:1):0;
      const prevention=active.includes('shield')?Math.min(2,armor.shield)*(doubled.includes('shield')?2:1):0;
      const preferred=!active.length||!masterwork||doubled.length===Math.min(limit,active.length);
      const name=active.map(slot=>(doubled.includes(slot)?'Double ':'Activate ')+armorName(slot,armor[slot])).join(' + ');
      const effect=[damage?`+${damage} return damage`:'',prevention?`prevent up to ${prevention} damage`:''].filter(Boolean).join(' · ');
      choices.push({slots:active,doubled,damage,prevention,preferred,label:active.length?name+' · '+effect:'Skip armour'});
    }
    return choices.sort((a,b)=>Number(b.preferred)-Number(a.preferred)||b.slots.length-a.slots.length||b.doubled.length-a.doubled.length||b.damage-a.damage);
  }
  function applyArmor(s,choice){
    const hit=s.pending, player=s.players[1-s.active];
    if(hit.armorResolved)return false;
    hit.doubledArmor=choice.doubled;
    if(choice.damage){
      const name=armorName('helm',player.armor.helm);
      hit.returnDamage=(hit.returnDamage??0)+choice.damage;
      if(player.matchArmourTracked){
        hit.armorReturn={name,amount:choice.damage};
        mechanicMeasure(player,'Status effect',name,'Bonus damage (nominal)',choice.damage);
      }
    }
    if(choice.prevention){
      const name=armorName('shield',player.armor.shield);
      hit.prevention=(hit.prevention??0)+choice.prevention;
      if(player.matchArmourTracked){
        (hit.mechanicFlat??=[]).push(['Status effect',name,choice.prevention]);
        mechanicMeasure(player,'Status effect',name,'Prevention (nominal)',choice.prevention);
      }
    }
    hit.armorResolved=true;
    updateDamage(hit);
    return true;
  }
  return {
    turnStartUpkeep: 'every-turn',
    id,board,upgrades:[],cards,promoId:35,oreType,materialName,armorName,beginMine,choices,eligibleArmor,armorChoices,applyArmor,armorNames,
    initialize(s,seat){Object.assign(s.players[seat],{forgeOre:[],armor:{helm:0,shield:0}});},
    complexity: 4,
    defenceDiceCount(){return 1;},
    resolveDefence({state,seat,defender,counts}){
      state.stage='damage';
      if(counts.Pick)beginMine(state,seat);
      if((counts.Forge||counts.Anvil)&&eligibleArmor(state).length){
        state.pending.armorDoubleLimit=counts.Anvil?2:1;
        state.stage='forgeMasterwork';
      }
      return state.stage;
    },
    cardRollSize(card){return card===35?1:0;},
    resolveCardRoll({id:card,seat,p,s,counts,bounded,drawCards,random}){
      if(card!==35)return;
      if(counts.Anvil){beginMine(s,seat);gainCP(p,3);}
      else drawCards(p,1,random,card);
    }
  };
})();
