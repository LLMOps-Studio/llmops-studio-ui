import { t } from '../i18n';

export type HelpDemo = 'band' | 'door' | 'order' | 'nodes' | 'words' | 'roles' | 'keys' | 'ci' | 'labs';

export interface HelpTopic {
  id: string;
  title: string;
  lead: string;
  demo?: HelpDemo;
  sections: [title: string, text: string][];
  /** The page of the app where the reader does it. */
  open?: { to: string; label: string };
}

export interface HelpFolder {
  title: string;
  topics: HelpTopic[];
}

export const HELP: HelpFolder[] = [
  {
    title: t('Start'),
    topics: [
      {
        id: 'what',
        title: t('What Evenbeam does'),
        lead: t('Evenbeam answers one question: is this version of your AI agent good enough for real users? It tests the version on questions with known answers and says PASS or FAIL, with numbers that you can check.'),
        sections: [
          [t('Why not just try it by hand?'), t('Five good answers can be luck. A gate asks many questions and calculates how much of the result can be luck. So two people who look at the same version get the same decision.')],
          [t('What it does not do'), t('It does not watch the answers that real users get. It tests a version before it goes live, and the live versions again each night. To test with real questions, import them in Datasets.')],
        ],
      },
      {
        id: 'first',
        title: t('Your first release'),
        lead: t('You need one agent, one dataset and one gate. The page of the agent always shows the next step.'),
        sections: [
          [t('1. Register the agent'), t('Give a name and choose a type. The type chooses the checks: chat, extraction, rag or code.')],
          [t('2. Make a version'), t('A version is a model plus a prompt. It never changes; an edit makes a new version.')],
          [t('3. Run the gate'), t('FAIL is normal at first. Open the gate, find the cause, correct it and make a new version.')],
          [t('4. Put it live'), t('After a PASS, make the version a candidate. A lead promotes it to production.')],
        ],
        open: { to: '/agents', label: t('Open Agents') },
      },
      { id: 'words', title: t('Words'), lead: t('The words that the pages use.'), demo: 'words', sections: [] },
    ],
  },
  {
    title: t('Releases'),
    topics: [
      {
        id: 'pass',
        title: t('Why PASS or FAIL'),
        lead: t('A gate is a test with a limit. Click the squares: each one is a question, green is a right answer. The version passes only when the whole band is to the right of the red line.'),
        demo: 'band',
        sections: [
          [t('Why a band and not one number?'), t('36 right answers of 40 is 90%. With other questions the result can be lower. The band shows where the real rate can be. The gate uses its low end, so luck does not help a version.')],
          [t('More rows, shorter band'), t('Try 10, 40 and 100 rows. With 10 rows the band is so wide that the gate does not decide.')],
          [t('When it says FAIL'), t('Look at the wrong answers first. Often one cause makes most of them. A lower limit makes a PASS, but not a better version.')],
        ],
      },
      {
        id: 'live',
        title: t('Going live'),
        lead: t('A version goes to production through a door. The door opens only after a PASS. Press the button without a PASS and see what happens.'),
        demo: 'door',
        sections: [
          [t('Who may do it'), t('An engineer makes a version a candidate. A lead promotes it. An admin can do it without a PASS, but must write why.')],
          [t('Where a lead sees it'), t('The inbox lists each candidate with a PASS that waits for approval.')],
        ],
        open: { to: '/inbox', label: t('Open the inbox') },
      },
      {
        id: 'model',
        title: t('Change the model'),
        lead: t('You can move an agent from a local model to a provider, or back, without a change for the users until the new one passes.'),
        sections: [
          [t('How it works'), t('Open the agent and choose “Change the model”. Evenbeam copies the live version with the new model and runs a gate against the live one.')],
          [t('Live and back'), t('After a PASS, one click makes the copy live. One more click goes back to the version before.')],
          [t('A model is closed'), t('When the gateway is local-only, no text leaves the installation, so the models of providers are closed. An admin controls this.')],
        ],
      },
      {
        id: 'back',
        title: t('Rolling back'),
        lead: t('When a live version makes problems, a lead can go back to one that was live before, with one reason.'),
        sections: [
          [t('Why no new gate'), t('The old version already passed, and in a problem each minute counts. A team that wants a gate first can switch it on in Teams, Rules.')],
          [t('What stays'), t('Nothing is deleted. The version you leave keeps its gates, its notes and its number.')],
        ],
      },
      {
        id: 'night',
        title: t('The nightly check'),
        lead: t('A version can get worse while nobody touches it: a provider updates a model, or somebody changes the dataset. So the live versions are checked again every night.'),
        sections: [
          [t('Same inputs, no new run'), t('If the model, the prompt, the dataset and the suite are the same, the last result stays. This saves time and money.')],
          [t('On or off'), t('An admin sets the hour, or switches the check off, on the Checks page. No restart is necessary.')],
          [t('Nothing goes back by itself'), t('A FAIL in the night does not change the live version. It goes to the top of Fleet and into the inbox, and a person decides.')],
        ],
        open: { to: '/checks', label: t('Open the nightly checks') },
      },
    ],
  },
  {
    title: t('Gates'),
    topics: [
      {
        id: 'order',
        title: t('The order of a gate'),
        lead: t('A gate always does the same four steps.'),
        demo: 'order',
        sections: [
          [t('Where the checks come from'), t('The type of the agent chooses a suite, and the suite is the list of checks. Open Suites to see each check and what makes it fail.')],
          [t('When a gate runs'), t('When a person presses Run gate, when CI calls it, and each night for the live versions.')],
          [t('A gate that hangs'), t('Press Stop on its page. A stopped gate gives no verdict; an earlier verdict stays.')],
          [t('The signs of the models'), t('Green: the model runs on this computer. Blue: it runs on your Ollama on another computer. Violet: it runs at a cloud provider, and the text leaves this computer.')],
          [t('Tokens left'), t('The top bar shows what the project may still use today. An admin sets the limit in Projects. It is the limit of Evenbeam; a provider can have its own.')],
          [t('Pause or stop'), t('Pause holds a run or a gate; Resume goes on with the same run and the answers it has. Stop ends it. After a stop, a new run can take over the answers.')],
        ],
        open: { to: '/suites', label: t('Open Suites') },
      },
      {
        id: 'limits',
        title: t('Limits'),
        lead: t('A suite is a list of checks with limits. For a rate, the low end of the band must reach the limit.'),
        sections: [
          [t('Which limit fits?'), t('Think about the cost of one wrong answer. For a refund, 0.70 can be too low. For a tag that a person checks later, it is enough.')],
          [t('Against production'), t('Both versions answer the same rows, and the gate compares them row by row. The new version must not be worse by more than the margin. “Not worse” is not the same as “better”.')],
          [t('Change a limit'), t('Open the agent, then Settings. The change is only for this agent.')],
        ],
      },
    ],
  },
  {
    title: t('Build'),
    topics: [
      {
        id: 'nodes',
        title: t('Nodes'),
        lead: t('A workflow goes from left to right: data, answers, checks, verdict. Move the pointer over a node to see what goes in and what comes out.'),
        demo: 'nodes',
        sections: [
          [t('What comes next'), t('Select a node. Studio shows the nodes that fit after it and draws the lines for you.')],
          [t('When a line is refused'), t('An output fits only an input of the same type. Studio tells why, and one button puts the missing node between.')],
          [t('Many nodes'), t('Hold Shift and drag to select many nodes. Then move or delete them together. Align puts them in order.')],
        ],
        open: { to: '/studio', label: t('Open Workflow Studio') },
      },
      {
        id: 'labs',
        title: t('Labs'),
        lead: t('A lab tests one part alone, before you build the workflow. Nothing in a lab changes a live version.'),
        demo: 'labs',
        sections: [[t('A lab is not a gate'), t('A lab uses few examples, so its numbers help you to choose, not to decide. The gate decides.')]],
      },
      { id: 'keys', title: t('Keys'), lead: t('You can do everything with the mouse. These keys are faster.'), demo: 'keys', sections: [] },
    ],
  },
  {
    title: t('Team and API'),
    topics: [
      {
        id: 'roles',
        title: t('Roles'),
        lead: t('A person has a role in the team and a role in each project. A team lead is a lead in every project. The others need a role in a project; without one they see only its name.'),
        demo: 'roles',
        sections: [
          [t('Admin'), t('An admin adds people and teams, controls the providers and reads the audit log.')],
          [t('Passwords'), t('Only you know your password. If you forget it, an admin sends you a link that works one time, for 24 hours. Your old password works until you use the link, and you can cancel it.')],
          [t('Your profile'), t('Click your initials in the top bar to change your name or your password, and to see your roles.')],
        ],
        open: { to: '/teams', label: t('Open Teams') },
      },
      {
        id: 'ci',
        title: t('CI and the API'),
        lead: t('Run the same gate from GitHub Actions or any terminal. Exit code 0 is PASS; 1 is FAIL or NOT_ENOUGH_DATA.'),
        demo: 'ci',
        sections: [[t('What you need'), t('An API key from Access. Make one key for one project, with the role engineer.')]],
        open: { to: '/access', label: t('Open Access') },
      },
    ],
  },
];

export const TOPICS: HelpTopic[] = HELP.flatMap((folder) => folder.topics);
