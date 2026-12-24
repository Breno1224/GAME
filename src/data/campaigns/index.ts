import type { CampaignDef, CampaignId } from './types';
import { eden } from './eden';
import { nexus } from './nexus';
import { helios } from './helios';
export const CAMPAIGNS: Record<CampaignId, CampaignDef> = { eden, nexus, helios };
export const CAMPAIGN_IDS: CampaignId[] = ['eden', 'nexus', 'helios'];
