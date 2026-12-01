// Generated manifest: run node tools/build-offline-manifest.cjs after changing runtime files.
const scope = self.registration.scope;
const cachePrefix = 'dice-throne:' + scope + ':';
const version = '0.53.53';
const assetCacheName = cachePrefix + 'verified-assets-v1';
const manifest = /* manifest:start */
[
  ["index.html","2f8f838f2420252b34937ab552436da8748336dd54b439aacde97cc89402b6cd",18196],
  ["dice-throne-logo.png","65d89b6a2a74f0b707d8ee6adc88ed95a22d6ee3984483ea491a8a92872f9894",428199],
  ["match-ui.css","40ac1e4d4f8254b03a62ec4a9571b543dbdc5a510aa17f8a04e6fde8027405ef",27571],
  ["manifest.webmanifest","ea66b091678850f7fc7583f107d7638f59481325adf743fb970a9f63b5db87a4",542],
  ["install.js","88895c721f4c4661f857ca7f1ef04f071f1707b86c56b8c972a8f84fe06a0bb6",6758],
  ["heroes/barbarian.js","d3d0bc670753d8a903d02e156e2dcd7a233f237921468c810abf287c7679cbc8",5032],
  ["heroes/moon-elf.js","3f71c5fcb68bf6bbb94561faa5ee0dce1e313864372efd47434f517289df65c8",5127],
  ["heroes/pyromancer.js","e24a44e12bbd4cee2feb80fb7e149cf724040defe68c260b01e51a8de2d53816",5032],
  ["heroes/shadow-thief.js","2ac00854aa2f86e2425926e11cea76256e7c79ce32b27129dfc4c7b8b54fd333",4182],
  ["heroes/monk.js","85336b20953fcd399ff55c5428fbad6d6d3c1e2a962f8a27d9a626d391ae9c8a",4663],
  ["heroes/paladin.js","0a890808756850426e10a42ba4c87d960501ad98b28f2836bd558715133a0c16",5861],
  ["heroes/ninja.js","9adf3a81a09da84969606d7e5d1077bff7092766ff3a608fc7b2d0c89d83c798",5707],
  ["heroes/treant.js","3e3adc8a6823e9455525416d609ccb460fa5858568ad613f1e26195bbf643c8f",5831],
  ["heroes/cursed-pirate.js","d79f08ea9cf82c360c4f460773abb091f9d09ddb7fd4c7655037a4aac8016bf3",13329],
  ["heroes/artificer.js","07417385de7dc0d9ec6074b2eabff322353396bfd7d11b81afa6bf0e86ed9e29",8326],
  ["heroes/seraph.js","af4dfe8e4d89a1c545c85f76184313e54588cb9d6a748db92f9d0e680e475b97",7180],
  ["heroes/vampire-lord.js","6b8018ca0483017f7020fe6e2673c1523351a59f6997f260e8f31b055545f01e",6977],
  ["heroes/gunslinger.js","c8ae3d979fe02c38537ef95bca53325d696ea5990db90daee5a68f889877142c",4895],
  ["heroes/samurai.js","6616580e5c7352fc07c1c0c225c4118f1a96562c07a4aa70800a2fd88dc6d584",5101],
  ["heroes/tactician.js","e29c275c0d927a83804ffcc8d713439e0f0540ff3a89ae11b72bb15f1725082c",5667],
  ["heroes/huntress.js","0e1b344094a1a518cef32102b6bcd28603490cf29819a3f66611cd58bb6ff932",6124],
  ["heroes/headless-horseman.js","6d6796073c651d9c6ce34900169c11d2f2d12786cb0efda313b12dab6139040c",6600],
  ["heroes/necromancer.js","8b93c825f3909a59ad94b03715749f95d6f225b9839cfadd68267f7d36f73bca",6853],
  ["heroes/pale-lady.js","2acf3370bac38f48118e1968640c3d68ecb5c44140bcbdbe7e21262152bc23a7",7392],
  ["heroes/raveness.js","33769831070c3f91a724edeef043738d4128d487243167e8b1b3b3447e60eed3",7853],
  ["heroes/druid.js","eff51584e80f040f2ac42f2264bdd513a4f224a1ba2ecc7a74b7c250ed72183c",6914],
  ["heroes/duelist.js","e449124320e23d82da91b5861f6028977f3a30b63235ee8993606351c5ddfec0",6565],
  ["heroes/forgemaster.js","4ed9fe274eb5d98b79fbe9d2356a6d39fa47e6e22a237b603fcfead5942fadd3",5507],
  ["heroes/sun-elf.js","7ccf92bd7d9621a007e5ec776c589d1ea62ce96970bc02d8a41651141a8ce419",7513],
  ["heroes/black-panther.js","1d475263e5ad16b87120d1b30c56f09c7a14a46cf2bdeff3d9bc9e82f2d48f00",6054],
  ["heroes/black-widow.js","6b0ec1c1a16ee636a58e981e55685ba855b624b1e9fa05b438f0ce3a2c4812d1",13594],
  ["heroes/captain-marvel.js","53ddba9512902b3b8812d99b11199f89441253a1ca199b304691cc276f14ee28",9973],
  ["heroes/doctor-strange.js","772002f27d453de1220b3482a4be34595a2282acddd7dc92b663e32201db3a1c",13328],
  ["heroes/loki.js","6209074efc6f1e6220df4d47cc1d72c752b4965829876c4363d06468552f0141",14424],
  ["heroes/scarlet-witch.js","5ba4d40842822685c3856c4d6905b17f83e8128743343fa75538c9b74786b695",12849],
  ["heroes/spider-man.js","649edadbf64bbed92f957168f0849706fa933d18d20e90b210fb3a6c04f18a05",8279],
  ["heroes/thor.js","a46057bff226d08fc5d9d328d18dc80a177482f9f7e533455378f48d03f5a3ed",15130],
  ["heroes/cyclops.js","07368963256dc1db11669a3ec1b16ff5a435efbf0e419de4f0f57a37cf061d27",17806],
  ["heroes/gambit.js","40df6ef97be13327cd6f095796f98745c0b591fd555830e7f14ce232c968636c",18915],
  ["heroes/iceman.js","b1e2ffb3d24d6515d5a9a5ae43c062a19467a4eb4c95f5b23295edae06529470",13982],
  ["heroes/jean-grey.js","25d3ad1684f4e76029cfaaff1589f1d991bb3dac38f5eda278f66fa8892207a1",13818],
  ["heroes/psylocke.js","dd4092d33c554b39505350e29e33fe15e4ea8ded998b7f6dc940d41f0d6b2a37",12266],
  ["heroes/rogue.js","49e18cf04467cc2c4644a1d3cb452b1dcddbe7f4192c00c8698b5267656be158",12327],
  ["heroes/storm.js","ded647c7ac4e2e901b7058675eba4a0e6b9dd91fc226940ae21f27a104b78ef9",12799],
  ["heroes/wolverine.js","8e3368f68100e3d5466afdfd6e0d1ce2744570c9e156493744e22f0ca5d58208",13036],
  ["heroes/alchemist.js","0dc7f456562c6281b1a3e9b226ae34a2214f05b0f95ad0ba3173eec4e060741d",15959],
  ["heroes/krampus.js","eefa3bf1df4ea6352df37815dacdc31a43666e8d4545fbd020b2654d3d43e44f",13680],
  ["heroes/mystic-brawler.js","8d028a94266ad4a760bcd4465fad5219cd7e9dfed82f89f95f48288132b97df2",12778],
  ["heroes/santa.js","71a5105dd39a05c428d772ca078fbf7127bbdbe33f6eee3521f66f7ed34ff933",15316],
  ["heroes/deadpool.js","055c583ef5f7eafa39c275a780b19052a9de9b7a305b95f6c75e61108a9b095c",17297],
  ["damage.js","0e449bdc83077bf57da5f11c63a268100a9c67df265c2f52af115ca03a413672",4939],
  ["turn.js","eb490eb9819bdb5c67f9eba5325a0d4690dde0ec4408ab9cd99a1fd536e5d256",9186],
  ["rolls.js","7cca75b07ec5786144a64e5071185bee0afd2bf47b629ca1de5a89dd1ca6ac17",16027],
  ["engine.js","b1cd27a63c3c8338d8d52e859ce16fd4ee01de9c45bfd00f5dcfd578c5c12202",225794],
  ["integration.js","4dfae0ca0759527cff37419a2c1f969f8f1eae883943ac028a831a7a56165f47",7706],
  ["app.js","8a5673a63dd8860f56d3472b417d42976ee47090371efe8fd82fac6a1826bdb3",288681],
  ["art-shared.js","1afd929c036c18701f446a2180a27275dc5f4169dba9b1cb57871f8d467112b9",815285],
  ["art-shared-marvel.js","84858109b11a873a2cf34c906cdd0cdd6005d512379bd71a52a9994e8a0b658e",1146062],
  ["art-hero-1.js","524e7c1764a74f980643df5cb3d63be52099bcad7bcac348f1f78ad06a3971df",2538518],
  ["art-hero-2.js","682a8df94b2d482118ebd7e90a5800b311f209dc55b87b1f64f240df556b238a",8606498],
  ["art-hero-3.js","bbad0383f396b67c938f3751bff6b3591164ffd5973e6be3a3e3f47567e6cf15",3395054],
  ["art-hero-4.js","daff4111e72c291a077029bd2fd421ef2a9ad06cdeb0ef444a0016847140e302",2520938],
  ["art-hero-5.js","39d0f17e31af15cfaccb7f3f7e546fbc07d8d573b4f04bcad0a677d420d189c4",2431258],
  ["art-hero-6.js","0efa189000f2801a50bcfb59473ad6cab54d4249d90ee62a967b71b89ba45bd0",4942374],
  ["art-hero-7.js","e8b08930577cee761f7b2fd89a75343ab6a4ea7071c9f9e3434edb5c8bb88e08",3842198],
  ["art-hero-8.js","77a6a3ad3bbf07b506f501b2facbbd21ce65e9fe4f81a6d507abc3cf06ad5ada",5020578],
  ["art-hero-9.js","9a98cf1e4e8ff082a6df932c0c242971eeb2ec565e9df37fcd4880bc6c47fba5",7313646],
  ["art-hero-10.js","8834c8054f436181725600b7666b9d047626e70668d0b4884638afafbb8e3b8c",4168916],
  ["art-hero-11.js","fe6900da814597d1ad44bbb80604f8aadbaa3a25678acdfced2dc45940072496",4918931],
  ["art-hero-12.js","7eff14d7c66de69124a9557653f0c972d7efc6f21eee8c83579117a443c0b9e0",3680598],
  ["art-hero-13.js","970773c902cccc198155c08eb2acca52e7fcd3ef5b45ad66b7bdc3a17f8c1538",4520098],
  ["art-hero-14.js","d8c7508f7a87f2cb58d8ec86af9e6d88ee28681498aa88ee4f3aef6ab00e2d23",4520663],
  ["art-hero-15.js","6e49a251cbc5c016e5ac9975117f4a8ba56465c7cec2fb8fdb76bfe5755ecfec",4530304],
  ["art-hero-16.js","ce76c744d82bbc088195efc927520e810e8270a3160a8e04ab50eee2a1e13bad",4382338],
  ["art-hero-17.js","139e8d179b3bbc46791a35b637a6a9754584b344a15aee9aba91728f5c47efaa",7120058],
  ["art-hero-18.js","b9cbec26c4d833de3ba1de1dbe7c70fab6097b830d38ec5764e92ff433f833a6",10702687],
  ["art-hero-19.js","9ac60306a85d97e07539d288be294e4f9244734b948a8e4ca07353989c5886df",8767602],
  ["art-hero-20.js","f1a31158a271db321b481359c7df8fdaa35957f218e810c79ffd298a25cda08f",5761754],
  ["art-hero-21.js","d575408e06889e85f3a63b49c875cb553f9e712610086f663f7154ef00f3f188",10260516],
  ["art-hero-22.js","8e4d6e2e4a071a47d084289d64880dae43409e4b3732f63f35fd2b8afb3261da",6946275],
  ["art-hero-23.js","6ecfb510385167931e719b4551871bbad556378b0c013084559b2381530d07dc",8705474],
  ["art-hero-24.js","dc01a390c2410dd7c589b30af16180635c1e5a1fb5ca88c3cabaae293b9f7439",6801667],
  ["art-hero-25.js","74bda2112c289b0a3aadd3cc01242639ecb9a08d62ef00d9d207b46de1eaaed8",5121478],
  ["art-hero-26.js","6ad95a1dc13990ff07ca5c78d1aba1b43c473fc0fbee75e10ecd1a429f4682f6",4126175],
  ["art-hero-27.js","6d84dfda1db488d183fb6f6df33b09df929e908dd7dfea24e1ec3ba9036b0b70",4934807],
  ["art-hero-28.js","63d951c0a0f976bbf5a1f6ac5a684ff947b965a0720fad06e112a8b79fe3cfad",5023680],
  ["art-hero-29.js","e88206605cb311393dad9e50f057ea13dba0ed375d64ca4bd7192813dd3eb074",4898700],
  ["art-hero-30.js","788cc0c7209de2ef0a5e4951b3266cb35e05b87f7c874884da9aaaa5bba8d2ec",4488046],
  ["art-hero-31.js","5971a332e8df60649da3330f52db23f2a919cd0622d30857f9abe2978d18fb8d",4321442],
  ["art-hero-32.js","857cc42b40670813207cffffa7ee876cbe8c31430a29b09826a12d1d82dda595",4404893],
  ["art-hero-33.js","eaa8eae88eb3c71bb9ab07e7e25c83c99274f47140998cab630392f1f4db3b18",3939316],
  ["art-hero-34.js","7c3ab11e0dcc384eab1bd26682f5e1997546aba49d8906ec95ca6c9013f36349",4323817],
  ["art-hero-35.js","39e67b881627c0cf8e19b775eef39c23230da5d8bd8fa9ee9ae01a5384a07cda",4188540],
  ["art-hero-36.js","65cc36c5317cb7ce5ddfc4e9c655efb504b7f691405c2f911b213f33eaa2e71d",6127425],
  ["art-hero-37.js","127a5453a0227c5b3a393f37ab0bf240a67c82268fbb16ab98618cd93000a579",3575496],
  ["art-hero-38.js","1cf87c650433a93d32ac294d74616b7b42a54561c7b2d64eb0aff208bd86e4b3",3695045],
  ["art-hero-39.js","cd15f91004778b80ab8c51436637aa15fa6e69ee659d197b80c6cb62f34a825d",4102804],
  ["art-hero-40.js","d4053e9c2e02109c567ac2c11c9203f097e3afb743c629830796ad521f853a9b",3959893],
  ["art-hero-41.js","bbea79bfaf2f7e3d6791706a80a0306f020b50c996c11c1d1606c5ab91fe6586",5527532],
  ["art-hero-42.js","5ff896ec55e50a092f80b795e1fae6c87f9c8bee3ac285ed7d87b8cc6543e516",4104991],
  ["art-hero-43.js","e3490825b8cffb1dafe01adacf7be37c4a73afb8f4019aff5c93dafcc8cb76f9",3762997],
  ["art-hero-44.js","2746a0311088332cb923f96afed1fc213c736763695d64de43bf7b4cb3f229ad",3520071],
  ["art-hero-45.js","0a15229e52c5b2b8a1c86177c99fa6c66c180e7acaec79d8655f338e529f57cb",4477491],
  ["icons/dice-throne-192.png","a218bf8153c5c1a6b886925629b815d68a77463ec843c467ec1ed4b4a0dc2da2",25211],
  ["icons/dice-throne-512.png","9f5b3cbe5081f5a62e5cae6bd12f92efd0321d026528a6f3c025965c3d0cf3e3",122562],
  ["icons/dice-throne-maskable-512.png","1d96caa66bd0e16c32a566a635b6b0b27897c9a49688639011d27b4bec9863a7",77299],
  ["portraits/barbarian.webp","5b9b9c182b193c24dc53913498f15fd8b72bbb0cf6123378ad6b9102be00fd21",32474],
  ["portraits/moon-elf.webp","f98855615fbe7a7a8095c29a182f70da312db850f0d2fe0bff86b0b3327aebe5",25102],
  ["portraits/pyromancer.webp","114c390372deebac503cfcb80f4230caa47bf5b7593f72b2ddbe79c4d133c098",32802],
  ["portraits/shadow-thief.webp","d7c7193fc2e73647343e5cae1cd83977aabec64ec936162e7b01e98af031fd88",25580],
  ["portraits/monk.webp","adc8d1bdf5933d529c9b83f5668b16a070f30b223da555d2fd5c594b63a34eb3",23870],
  ["portraits/paladin.webp","cee940c9347cfd9954a68c2013d50425d32a0665c7b2106564c2db2dab9ff5a3",36616],
  ["portraits/ninja.webp","7b7d309e900795ba30213368d49162955f350a27a764fa200a14e6f197f16c24",19284],
  ["portraits/treant.webp","496640844a8bf1ab55b718131badab4c02eaef398120628b2865a185f0cafba4",22444],
  ["portraits/cursed-pirate.webp","d92a798b2b338f7d473038aa8eccc9b656f0bafdb4f4fd9bfc4f3efbfdd9723f",23498],
  ["portraits/artificer.webp","5c0a1c0798d8f51136f79db144a935592d0e646460781127cb8b24e794d0ac38",35974],
  ["portraits/seraph.webp","03256bf4ca8f55223c10eeee58258d0eeda20966814ade6ce4fabbc714a63c69",32054],
  ["portraits/vampire-lord.webp","7c2b1e37496647102e8abf3f028285c9041882f983cb90d49f70f5a025aaf341",23758],
  ["portraits/gunslinger.webp","39c8adecc7842a1b3c216b8824c708e70b88b19ebb8b20383fa2729ab69cc6c2",25656],
  ["portraits/samurai.webp","da453df02dbc81fa4e1f4a4e232b0074f05291c2eb5e0f233feaaf8b24ad9ff9",35368],
  ["portraits/tactician.webp","d07e04083a5c20279d2a9041597cd0ff2194345369d266f2c1b56884acad37e1",25468],
  ["portraits/huntress.webp","df5cbc5e137d2c0c24ae74f1d96af6d903f99ce09930ce2a2e3411a59a1b48ef",22570],
  ["portraits/headless-horseman.webp","cb0a0c4d5004bc5a9f7000b0ee325b5fb352e166ba5bb1035be65e1101eb2b69",23246],
  ["portraits/necromancer.webp","76f620f0446f50bd13ad738e4690a0262359a056f69a6839d8f8a5c48336e742",29548],
  ["portraits/pale-lady.webp","325d1671ca1302cf5e1a77e82b5b7bdc490aebcc2da227336b6735e292155899",28518],
  ["portraits/raveness.webp","6d9c615a804e68df4cb94e60db06ce73a010e3eff24a07d14a88186795960331",32232],
  ["portraits/druid.webp","b808f632c734743e5004873dc39b334596acf51f5b9169c9db5add131e080fb5",30988],
  ["portraits/duelist.webp","135b1bebf6de0a7c09d15ae50204845bee3653b61bf874a4b356ee2859b04a5c",20580],
  ["portraits/forgemaster.webp","3eca727d0bb6b1b044fbd38ae161574fa0bf3c25d78726f3a79664f1f9ee105e",34150],
  ["portraits/sun-elf.webp","0cd9ba57b185649ee69b4020785791c7004e01e4b2e0193a39aab8349833dc56",30150],
  ["portraits/black-panther.webp","1f563b511a0c7ae16c726fd2d997db666f3b5a44211e722792d44991cd663277",18022],
  ["portraits/black-widow.webp","871a6f4906e173e3043c5f2afa41ebf0bd0340dc39429c5859cc2b2b0256e06c",23318],
  ["portraits/captain-marvel.webp","06ad4bc16726e238b17b9e9e9eb6afe842dcc0337314ed0aa85b04af48e7c085",29858],
  ["portraits/doctor-strange.webp","e58ee3c448f54323d4355361b862f11935648545a2f16bf4b3c3207dec434a6e",26962],
  ["portraits/loki.webp","ddbbd205e5ea64ba01df374fb4a6f6e9d111f6c5c4d88d456bb545f04608823f",25248],
  ["portraits/scarlet-witch.webp","aa0cb536a7d2768c14afdd8d347a60ff594431dff9600b6f7fb570ba4816e729",20382],
  ["portraits/spider-man.webp","7db32d5c4badc4ea77d134fd19ad89353e426785e79467134d42cadc7b1a4682",18124],
  ["portraits/thor.webp","a7cca81c61e57d88c938e5e242e00012a9bee9eb466a38f1c908b5db5d22ec87",24442],
  ["portraits/cyclops.webp","0eabbbe41c0ff10ee6b5577f305c1c25afbf59f9cd3cd57748901804c5ee68c1",25496],
  ["portraits/gambit.webp","771f83134aaaad7e1a4ce2bf68a7bd808e8feff30c1dabce62bec4a364a1878a",22930],
  ["portraits/iceman.webp","93f4c1b230e367977c7fb73ff72e7a0a7668a87d4823d2dd813a0a9da98579a7",27956],
  ["portraits/jean-grey.webp","b2d548b7786505ffc5a3c828cd4ea0758bf1c0f65b1f763e755683f3b50f6c1a",26880],
  ["portraits/psylocke.webp","4c0cfa412bd9491141cd226cdd90db0f2c166bb578f2ebd88170906e77480fae",20212],
  ["portraits/rogue.webp","b5606b37d0eba93d8d47a71c41b01f20b15ba4005f2dab57eb599361ab036160",26298],
  ["portraits/storm.webp","70237615658cc67f0b322b51737f16f04c8a3b54859f1499f411cb37a2945427",23500],
  ["portraits/wolverine.webp","8f89a681340af935e7ed1e68d3aaea58325cf3589ec9ced4f413c03231c1ee40",24388],
  ["portraits/alchemist.webp","0101ee626cf43fef25874aa5a4bddebfb4775b5910196884492aba7ddfd0801f",19234],
  ["portraits/krampus.webp","604c44a3cca3110086fa8c6fa3f139fd4201e3ec78d54c91f059ca4ca3482091",29120],
  ["portraits/mystic-brawler.webp","94c921889572fde3e020d49639c6fe05fee5ffa9d9accfcaf0f22e419de71ca6",19334],
  ["portraits/santa.webp","06320a1934d855e9368effc50048696c257c17e2965dba2e5cf8d1896536aa9d",28804],
  ["portraits/deadpool.webp","3a7ebd84399747e00385ec295acef104a930dc220141f52e0bb1f40697d4a522",18040],
  ["player-aid/turn-summary.webp","b3e1474b16a50953e9a28dd8a28843ca4022946f351ede580e2ea404a77fb9da",123336],
  ["player-aid/quick-reference.webp","22188cbc2b517bd2c1c951514e7024b21a39f7df9f2a0199ddac5424f78a259b",347916],
  ["player-aid/damage-cheat-sheet.webp","9a8ccb50af18f5b51d3ad916c34d54288341837d2edf3758926c9ecd1298e878",37388],
  ["icons/storm-uncharged.webp","a60cefe370c828b0530c2cd7e4a0165608ddef232e1d7b3724354921addcf0f4",4236]
]
/* manifest:end */;
const entries = manifest.map(([path, hash, bytes]) => {
  const url = new URL(path, scope).href;
  const key = new URL(url);
  key.searchParams.set('__dt_sha256', hash);
  return {url, key: key.href, hash, bytes, path};
});
const byURL = new Map(entries.map(entry => [entry.url, entry]));
const shell = new URL('index.html', scope).href;
const keys = new Set(entries.map(entry => entry.key));
let preparation;
let status = {phase:'checking', completed:0, total:entries.length, reused:0, downloaded:0};
const packet = () => ({type:'dt-offline-status', version, ...status});
async function report(patch) {
  status = {...status, ...patch};
  // Progress reporting must never make cache preparation fail.
  try {
    for (const client of await self.clients.matchAll({type:'window', includeUncontrolled:true})) {
      if (client.url.startsWith(scope)) {
        try { client.postMessage(packet()); } catch {}
      }
    }
  } catch {}
}
function describe(error) {
  return error?.name === 'QuotaExceededError' ? 'Not enough browser storage. Free some space and retry.' :
    String(error?.message || error || 'Offline preparation failed').slice(0,200);
}
async function verified(response, entry) {
  if (!response || response.status !== 200 || response.type === 'opaque') return false;
  // Hash a single resource at a time; the largest existing bundle is about 11 MiB.
  const bytes = await response.clone().arrayBuffer();
  if (bytes.byteLength !== entry.bytes) return false;
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,'0')).join('');
  return hash === entry.hash;
}
async function fetchVerified(entry, cache) {
  let lastError;
  for (let attempt=0; attempt<3; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 120000);
    try {
      const response = await fetch(entry.url, {cache:'no-store', credentials:'same-origin', redirect:'error', signal:controller.signal});
      if (!await verified(response, entry)) {
        try { await response.body?.cancel(); } catch {}
        throw new Error('Resource missing or version mismatch: ' + entry.path);
      }
      await cache.put(entry.key, response);
      return;
    } catch (error) {
      lastError = error;
      if (error?.name === 'QuotaExceededError') throw error;
    } finally { clearTimeout(timer); }
    if (attempt<2) await new Promise(resolve => setTimeout(resolve, 300*(attempt+1)));
  }
  throw lastError;
}
function oldVersionCache(name) {
  return name.startsWith(cachePrefix) && /^\d+(?:\.\d+)+$/.test(name.slice(cachePrefix.length));
}
async function missingEntries(cache) {
  // The key is written only after verifying its contents. Cache Storage may evict data.
  const present = new Set((await cache.keys()).map(request => request.url));
  return entries.filter(entry => !present.has(entry.key));
}
async function prepare() {
  if (preparation) return preparation;
  preparation = (async () => {
    await report({phase:'preparing',completed:0,reused:0,downloaded:0,error:null});
    try {
      const cache = await caches.open(assetCacheName);
      const oldCaches = await Promise.all((await caches.keys()).filter(oldVersionCache).map(name=>caches.open(name)));
      const missing = new Set((await missingEntries(cache)).map(entry=>entry.key));
      for (const entry of entries) {
        let reused = !missing.has(entry.key);
        if (!reused) {
          // Migration from pre-hash caches. Matching a filename alone is not sufficient.
          for (const old of oldCaches) {
            const response = await old.match(entry.url);
            let matches = false;
            if (response) {
              try { matches = await verified(response, entry); } catch {}
            }
            if (matches) {
              await cache.put(entry.key, response);
              reused = true;
              break;
            }
            try { await response?.body?.cancel(); } catch {}
          }
          if (!reused) await fetchVerified(entry, cache);
        }
        await report({completed:status.completed+1, reused:status.reused+(reused?1:0), downloaded:status.downloaded+(reused?0:1)});
      }
      if ((await missingEntries(cache)).length) throw new Error('Some offline resources were evicted during preparation.');
      await report({phase:'ready',error:null});
    } catch (error) {
      // Keep all verified resources for a retry, and never delete the live release on failure.
      await report({phase:'failed',error:describe(error)});
      throw error;
    }
  })();
  try { await preparation; } finally { preparation = undefined; }
}
self.addEventListener('install', event => {
  // No skipWaiting: an existing release continues to control its windows until they close.
  event.waitUntil(prepare());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(assetCacheName);
      if ((await missingEntries(cache)).length) {
        await report({phase:'failed',error:'Offline resources are incomplete. Reconnect and retry.'});
        return;
      }
      // Only after natural activation, when the old worker has no controlled windows.
      // A newer installation may already be staging; leave its entries alone.
      if (!self.registration.installing && !self.registration.waiting) {
        for (const request of await cache.keys()) {
          if (!keys.has(request.url)) await cache.delete(request);
        }
      }
      for (const name of await caches.keys()) {
        if (oldVersionCache(name)) await caches.delete(name);
      }
      await report({phase:'ready',completed:entries.length,error:null});
    } catch (error) {
      await report({phase:'failed',error:describe(error)});
    }
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if (event.data?.type === 'dt-offline-query') {
    event.waitUntil((async () => {
      if (!preparation) {
        try {
          const cache = await caches.open(assetCacheName);
          const missing = (await missingEntries(cache)).length;
          status = {...status,phase:missing?'failed':'ready',completed:entries.length-missing,
            error:missing?'Offline resources are incomplete. Reconnect and retry.':null};
        } catch (error) {status = {...status,phase:'failed',error:describe(error)};}
      }
      event.source?.postMessage(packet());
    })());
  } else if (event.data?.type === 'dt-offline-repair') {
    // Only the active controller is asked to repair. Never activate an update here.
    event.waitUntil(prepare().catch(()=>{}));
  }
});
self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const appNavigation = request.mode === 'navigate' && (url.origin + url.pathname === scope || url.origin + url.pathname === shell);
  const entry = byURL.get(appNavigation ? shell : url.href);
  if (!entry) return;
  event.respondWith((async () => {
    const cache = await caches.open(assetCacheName);
    const cached = await cache.match(entry.key);
    if (cached) return cached;
    // Do not mix newer network code with this release if an offline resource was evicted.
    try {
      await fetchVerified(entry, cache);
      return await cache.match(entry.key) || Response.error();
    } catch (error) {
      await report({phase:'failed',error:describe(error)});
      return Response.error();
    }
  })());
});
