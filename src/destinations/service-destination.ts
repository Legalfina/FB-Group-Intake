// Any tool reached with the owner's own API key (services/): the destination every one of them shares.
import type { ServiceSetup } from '../shared/types';
import { failed, type Destination, type TestResult } from './destination';
import { serviceFor } from './services';
import { ServiceProblem } from './services/service';

/** A problem thrown by a tool's code, as words for the owner (a bug shows its own message rather than nothing). */
function wordsOf(error: unknown): string {
  if (error instanceof ServiceProblem) return error.message;
  const reason = error instanceof Error ? error.message : String(error);
  return `Something went wrong (${reason}).`;
}

export const serviceDestination: Destination<ServiceSetup> = {
  kind: 'service',

  nameOf(setup) {
    const service = serviceFor(setup.service);
    return setup.targetName ? `${service.name}: ${setup.targetName}` : service.name;
  },

  whatIsMissing(setup) {
    const service = serviceFor(setup.service);
    const credentialProblem = service.credentialProblem(setup.credentials);
    if (credentialProblem) return credentialProblem;
    if (service.needsTarget && !setup.targetId) return `Press Connect, then choose the ${(service.targetLabel ?? 'list').toLowerCase()}.`;
    return null;
  },

  sitesNeeded(setup) {
    return serviceFor(setup.service).sites(setup.credentials);
  },

  async save(setup, person) {
    if (person.email.length === 0 && !serviceFor(setup.service).emailIsAField) {
      return failed(`${person.name || 'This person'} gave no email address, and ${serviceFor(setup.service).name} needs one.`);
    }
    try {
      return await serviceFor(setup.service).addPerson(setup, person);
    } catch (error) {
      return failed(wordsOf(error));
    }
  },

  /** Connects and reads the chosen list's fields: proves the key and the list, and writes nothing. */
  async test(setup): Promise<TestResult> {
    const service = serviceFor(setup.service);
    try {
      const targets = await service.listTargets(setup.credentials);
      if (setup.targetId && service.targetLabel && !targets.some(target => target.id === setup.targetId)) {
        return { works: false, message: `The ${service.targetLabel.toLowerCase()} "${setup.targetName}" is gone. Choose another.` };
      }
      await service.listFields(setup.credentials, setup.targetId);
      const where = setup.targetName ? ` (${setup.targetName})` : '';
      return { works: true, message: `Connected to ${service.name}${where}. Nobody was added by this test.` };
    } catch (error) {
      return { works: false, message: wordsOf(error) };
    }
  }
};
