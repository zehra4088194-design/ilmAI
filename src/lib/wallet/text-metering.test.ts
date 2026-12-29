import { describe, it, expect, vi, beforeEach } from 'vitest';
const m=vi.hoisted(()=>({settings:vi.fn(),actor:vi.fn(),balance:vi.fn(),reserve:vi.fn(),settle:vi.fn(),release:vi.fn()}));
vi.mock('./client',()=>({walletDb:()=>({from:()=>({select:()=>({in:m.settings})})})}));
vi.mock('./metering-context',()=>({currentWalletActor:m.actor}));
vi.mock('./balance',()=>({ensureWallet:m.balance}));
vi.mock('./charge',()=>({reserveGeneration:m.reserve,settleGeneration:m.settle,releaseGeneration:m.release,shouldUseWallet:vi.fn(),walletChargingEnabled:vi.fn()}));
vi.mock('@/lib/ai/gateway',()=>({gatewayChat:vi.fn(),GatewayError:class extends Error{constructor(message:string,public status:number){super(message)}}}));
import { assertUnitMeteringReady, meteredUnits, textMeteringSchema } from './text-metering';
const textTariff={provider:'groq',model:'openai/gpt-oss-20b',inputUsdPerMillion:.17,outputUsdPerMillion:.36};
function config(value:unknown){m.settings.mockResolvedValue({data:[
 {key:'study_text_metering',value},{key:'credits_per_usd',value:10000},{key:'min_credits_per_msg',value:1},
 {key:'standard_model_multiplier',value:1},{key:'premium_model_multiplier',value:4}],error:null});}
beforeEach(()=>{vi.clearAllMocks();m.actor.mockReturnValue({userId:'fixture',feature:'scan',chargedCredits:0});m.balance.mockResolvedValue({available:25,frozen:false});m.reserve.mockImplementation(async(args:any)=>({id:args.id,status:'reserved',duplicate:false}));m.settle.mockResolvedValue({});m.release.mockResolvedValue({});});
describe('independent and fail-closed usage rates',()=>{
 it('accepts existing text policy plus only an OCR rate, without inventing an image rate',()=>{
   expect(textMeteringSchema.parse({holdCredits:10,tariffs:[textTariff],unitRates:{ocrPage:.0001}}).unitRates).toEqual({ocrPage:.0001});
   expect(textMeteringSchema.safeParse({holdCredits:10,tariffs:[textTariff],unitRates:{unexpected:0}}).success).toBe(false);
 });
 it('allows OCR preflight without requiring a text hold or image rate; missing image still fails',async()=>{
   config({holdCredits:0,tariffs:[],unitRates:{ocrPage:.0001}});
   await expect(assertUnitMeteringReady('ocrPage',1)).resolves.toBeUndefined();
   await expect(assertUnitMeteringReady('image',1)).rejects.toMatchObject({status:503});
   expect(m.reserve).not.toHaveBeenCalled();
 });
 it('keeps unconfigured OCR failed before provider execution',async()=>{
   config({holdCredits:10,tariffs:[textTariff]});const run=vi.fn();
   await expect(meteredUnits('ocrPage',1,run,()=>({units:1,provider:'fixture',model:'fixture'}))).rejects.toMatchObject({status:503});
   expect(run).not.toHaveBeenCalled();expect(m.reserve).not.toHaveBeenCalled();
 });
 it('checks configured OCR balance and settles measured units, not a guessed image fee',async()=>{
   config({holdCredits:10,tariffs:[textTariff],unitRates:{ocrPage:.0002}});
   m.balance.mockResolvedValueOnce({available:1,frozen:false});
   await expect(assertUnitMeteringReady('ocrPage',1)).rejects.toMatchObject({status:402});
   const run=vi.fn(async()=>({text:'fixture'}));
   const result=await meteredUnits('ocrPage',1,run,()=>({units:1,provider:'self-hosted-tesseract',model:'self-hosted-tesseract'}));
   expect(result).toEqual({text:'fixture'});expect(m.reserve).toHaveBeenCalledWith(expect.objectContaining({credits:2}));
   expect(m.settle).toHaveBeenCalledWith(expect.objectContaining({charge:2}));
 });
});
