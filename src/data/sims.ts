import type { Sim } from '../types';
import { simArp, simEtherchannel, simJourney, simStp, simVlan } from './sims1';
import { simDhcpDns, simHsrp, simNat, simRouting, simTcp } from './sims2';

export const SIMS: Sim[] = [simJourney, simArp, simVlan, simStp, simEtherchannel, simRouting, simNat, simDhcpDns, simTcp, simHsrp];
export const simById = (id: string) => SIMS.find((s) => s.id === id);
