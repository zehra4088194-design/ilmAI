import {describe,it,expect,vi,beforeEach} from 'vitest';
const m=vi.hoisted(()=>({settings:vi.fn(),actor:vi.fn(),balance:vi.fn(),reserve:vi.fn(),settle:vi.fn(),release:vi.fn()}));
vi.mock('./client',()=>({walletDb:()=>({from:()=>({select:()=>({in:m.settings})})})}));
vi.mock('./metering-context',()=>({currentWalletActor:m.actor}));
vi.mock('./balance',()=>({ensureWallet:m.balance}));
vi.mock('./charge',()=>({reserveGeneration:m.reserve,settleGeneration:m.settle,releaseGeneration:m.release,shouldUseWallet:vi.fn(),walletChargingEnabled:vi.fn()}));
vi.mock('@/lib/ai/gateway',()=>({gatewayChat:vi.fn(),GatewayError:class extends Error{constructor(message:string,public status:number){super(message)}}}));
import {assertUnitMeteringReady,meteredUnits,textMeteringSchema} from './text-metering';
const tariff={provider:'groq',model:'openai/gpt-oss-120b',inputUsdPerMillion:.33,outputUsdPerMillion:.71};
function config(credits?:number){
 m.settings.mockResolvedValue({data:[
 {key:'study_text_metering',value:{holdCredits:10,tariffs:[tariff]}},
 ...(credits===undefined?[]:[{key:'study_local_printed_ocr_page_credits',value:credits}]),
 {key:'study_text_reservation_max_credits',value:200},
 {key:'credits_per_usd',value:10000},{key:'min_credits_per_msg',value:1},
 {key:'standard_model_multiplier',value:1},{key:'premium_model_multiplier',value:4}],error:null});
}
beforeEach(()=>{vi.clearAllMocks();m.actor.mockReturnValue({userId:'fixture',feature:'vision_scan',chargedCredits:0});m.balance.mockResolvedValue({available:20,frozen:false});m.reserve.mockImplementation(async(args:any)=>({id:args.id,status:'reserved',duplicate:false}));m.settle.mockResolvedValue({});m.release.mockResolvedValue({});});
describe('local printed OCR independent reservation',()=>{
 it('keeps old strict text JSON as-is and fails closed until separately approved',async()=>{
   config();
   expect(textMeteringSchema.safeParse({holdCredits:10,tariffs:[tariff]}).success).toBe(true);
   const run=vi.fn();
   await expect(assertUnitMeteringReady('ocrPage',1,true)).rejects.toMatchObject({status:503});
   await expect(meteredUnits('ocrPage',1,run,()=>({units:1,provider:'self-hosted-tesseract',model:'self-hosted-tesseract'}),true)).rejects.toMatchObject({status:503});
   expect(run).not.toHaveBeenCalled();
 });
 it('checks balance, charges a readable local page only once, and leaves image/other OCR disabled',async()=>{
   config(1);
   expect(await assertUnitMeteringReady('ocrPage',1,true)).toBe(true);
   await expect(assertUnitMeteringReady('image',1)).rejects.toMatchObject({status:503});
   await expect(assertUnitMeteringReady('ocrPage',1,false)).rejects.toMatchObject({status:503});
   await meteredUnits('ocrPage',1,async()=>({text:'Textbook sample'}),()=>({units:1,provider:'self-hosted-tesseract',model:'self-hosted-tesseract'}),true);
   expect(m.reserve).toHaveBeenCalledWith(expect.objectContaining({credits:1}));
   expect(m.settle).toHaveBeenCalledWith(expect.objectContaining({charge:1}));
 });
 it('does not bill if the local provider fails or is not actually local',async()=>{
   config(1);
   await expect(meteredUnits('ocrPage',1,async()=>{throw new Error('OCR failed')},()=>({units:1,provider:'self-hosted-tesseract',model:'self-hosted-tesseract'}),true)).rejects.toThrow();
   await expect(meteredUnits('ocrPage',1,async()=>({text:'wrong provider'}),()=>({units:1,provider:'gemini-flash-lite',model:'gemini-flash-lite'}),true)).rejects.toMatchObject({status:502});
   expect(m.release).toHaveBeenCalledTimes(2);expect(m.settle).not.toHaveBeenCalled();
 });
});
