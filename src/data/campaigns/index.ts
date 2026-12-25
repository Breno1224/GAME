import type { CampaignDef, CampaignId } from './types';
import { eden } from './eden';
import { nexus } from './nexus';
import { helios } from './helios';
import { boreas } from './boreas';
export const CAMPAIGNS: Record<CampaignId, CampaignDef> = { eden, nexus, helios, boreas };
export const CAMPAIGN_IDS: CampaignId[] = ['eden', 'nexus', 'helios', 'boreas'];
