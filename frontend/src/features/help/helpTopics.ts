import { t } from '../../i18n';
import type { AppView } from '../../components/layout/Sidebar';
import type { UserRole } from '../../store/authStore';

// The questions and answers of the help chat.
// When a button or a page changes its name, change it here too.

export interface HelpTopic {
  id: string;
  question: string;
  /** Other words people may type for this question. */
  keywords: string;
  /** Short text, shown before the steps. */
  text?: string;
  steps?: string[];
  /** Shown after the steps. */
  note?: string;
  /** Pages where the question is suggested. The first one is the page the answer is about. */
  views: AppView[];
  /** Who can do this. Left out = everyone in the company, except employees: they only have reports, plans and attendance. */
  roles?: UserRole[];
  /** Also for employees. */
  employees?: true;
}

const MANAGERS: UserRole[] = ['COMPANY_ADMIN', 'ENGINEER'];
const REPORT_WRITERS: UserRole[] = ['COMPANY_ADMIN', 'ENGINEER', 'OWNER'];
const COMPANY_ADMIN: UserRole[] = ['COMPANY_ADMIN'];
const PLATFORM_ADMIN: UserRole[] = ['ADMIN'];

export const helpTopics: HelpTopic[] = [
  // ---- 3D model ----
  {
    id: 'model-use',
    question: t('How do I use the 3D model?'),
    keywords: 'view rotate zoom move mouse camera navigate look inside 3d page model',
    steps: [
      t('Open “3D model” in the project menu.'),
      t('Drag to turn the model and scroll to zoom. On a phone, use one finger to turn and two to zoom.'),
      t('Click a building to open it, then click a floor in the “Floors” list to look inside.'),
      t('Click “Whole building” or “All buildings” to go back.'),
    ],
    views: ['model'],
  },
  {
    id: 'model-tour',
    question: t('How do I show a building to a client?'),
    keywords: 'tour present presentation video film camera walk inside rooms fullscreen customer demo',
    text: t('Open “3D model” and click “Tour”. The camera goes around the buildings, opens the floors and looks into the rooms by itself. Open one building first to see only that one. The rooms need an IFC file.'),
    views: ['model'],
  },
  {
    id: 'model-ifc',
    question: t('How do I upload an IFC file?'),
    keywords: 'add import design revit archicad tekla 3d model building replace',
    steps: [
      t('Open “3D model” and click the building.'),
      t('Under “Model file”, click “Upload IFC file” and choose the .ifc file.'),
      t('Wait until the model is built. A big file can take a minute.'),
    ],
    note: t('If the file has a different number of floors, “Use the floors of the file” changes the building to match it. Removed floors lose their finished ticks.'),
    views: ['model', 'buildings'],
    roles: MANAGERS,
  },
  {
    id: 'model-glb',
    question: t('How do I show a realistic design?'),
    keywords: 'glb gltf add blender sketchup materials textures colours colors furniture upload real look',
    steps: [
      t('Export the building as one .glb file, with its textures inside (up to 60 MB). In Blender: File → Export → glTF 2.0.'),
      t('Open “3D model” and click the building.'),
      t('Under “Realistic design”, click “Upload GLB file”.'),
      t('It is shown when “Finished building” is on.'),
    ],
    views: ['model'],
    roles: MANAGERS,
  },
  {
    id: 'model-file-types',
    question: t('What is the difference between IFC and GLB?'),
    keywords: 'file type types format formats which ifc glb dwg rvt support supported',
    text: t('IFC is the engineering file: it knows the floors, walls and doors, so it is used for “Progress” and for filling in the floors. GLB is only for looks: real materials and furniture, shown in “Finished building”. Each building can have both. Files like .rvt or .dwg have to be exported to IFC first.'),
    views: ['model'],
  },
  {
    id: 'model-progress',
    question: t('What is the difference between “Progress” and “Finished building”?'),
    keywords: '3d show showing update updated mode grey transparent not built yet colours colors legend finished stage look',
    text: t('“Progress” shows the building as it is today, from the floors ticked in “Project management”: formwork, rebar, concrete, then finished. “Finished building” shows the complete design. If a building looks unfinished in “Progress”, its floors are not ticked yet.'),
    views: ['model', 'management'],
  },
  {
    id: 'model-timeline',
    question: t('How do I see the site on an earlier date?'),
    keywords: 'timeline history past play video slider day before time progress',
    steps: [
      t('Open “3D model” and choose “Progress”.'),
      t('Drag the date slider under the model, or click “Play” to watch the site being built.'),
    ],
    views: ['model'],
  },
  {
    id: 'model-element',
    question: t('How do I see what a wall or door is?'),
    keywords: 'click element part info information details name column window picked',
    text: t('Open the building in “3D model” and click the wall, door or column. A card shows its name, its floor and, when a stage belongs to it, whether that stage is finished there. This works on the simple shape and on IFC files, not on a GLB design.'),
    views: ['model'],
  },
  {
    id: 'model-simple',
    question: t('Why is my building only a simple shape?'),
    keywords: 'box plain square not real missing design empty',
    text: t('It has no IFC file yet, so it is drawn as a simple shape with the right number of floors. Once an engineer or company admin uploads its IFC file in “3D model”, the real design is shown.'),
    views: ['model'],
  },

  // ---- Projects ----
  {
    id: 'project-create',
    question: t('How do I create a project?'),
    keywords: 'new add start site first begin',
    steps: [
      t('Open “All projects” and click “Create project”.'),
      t('If you have the IFC file of the site, choose it first: its buildings and floors are added for you. Or continue without a file.'),
      t('Fill in the name, location and dates, then click “Create project”.'),
    ],
    views: ['overview'],
    roles: MANAGERS,
  },
  {
    id: 'project-edit',
    question: t('How do I edit or archive a project?'),
    keywords: 'delete archive restore change rename remove dates name location client planned finish',
    text: t('Open the project’s “Project management” page. “Edit project” and “Archive project” are at the top. An archived project keeps all its data, and its attendance still counts in the payroll. Bring it back with “Archived projects” at the bottom of “All projects”.'),
    views: ['management', 'overview'],
    roles: MANAGERS,
  },
  {
    id: 'project-owner',
    question: t('How do I let the client see a project?'),
    keywords: 'owner share access customer invite email read',
    steps: [
      t('The company admin adds an account for the client in “Team”, with the role Owner.'),
      t('Open the project’s “Project management” page and click “Edit project”.'),
      t('Write the client’s email in “Owner email”, then save.'),
    ],
    note: t('The client can then log in, see this project and write reports on it, but not change it.'),
    views: ['overview', 'team'],
    roles: MANAGERS,
  },
  {
    id: 'project-status',
    question: t('What do “Healthy”, “At risk” and “Needs attention” mean?'),
    keywords: 'status badge colour color card project health',
    text: t('They sum up the project’s cost and schedule. For the reasons behind it, open the project’s “Alerts” page.'),
    views: ['overview', 'alerts'],
  },

  // ---- Buildings ----
  {
    id: 'building-add',
    question: t('How do I add buildings?'),
    keywords: 'new building tower villa block floors basements several many',
    steps: [
      t('Open “Buildings” and click “Add buildings”.'),
      t('Write how many there are, what their names start with, and their floors and basements.'),
      t('Or click “Add from IFC file” to add every building in the file with its floors.'),
    ],
    note: t('Each building gets the standard stages by itself.'),
    views: ['buildings', 'model'],
    roles: MANAGERS,
  },
  {
    id: 'building-floors',
    question: t('How do I change a building’s name or number of floors?'),
    keywords: 'edit rename basements basement levels count wrong delete building remove',
    text: t('In “Buildings”, click the pencil next to the building. The red button deletes it. The ground floor counts as a floor, basements are counted separately. Floors you remove lose their finished ticks.'),
    views: ['buildings'],
    roles: MANAGERS,
  },

  // ---- Stages ----
  {
    id: 'floor-tick',
    question: t('How do I mark a floor as finished?'),
    keywords: 'tick check done complete progress record update stage work checkbox',
    steps: [
      t('Open “Project management” and click the building.'),
      t('Click “Show floors” on the stage.'),
      t('Tick each finished floor, or click “Mark all finished”.'),
    ],
    note: t('The project’s progress and the 3D model change right away.'),
    views: ['management', 'model', 'buildings'],
    roles: MANAGERS,
  },
  {
    id: 'floor-locked',
    question: t('Why can’t I tick a floor?'),
    keywords: 'locked lock disabled cannot cant grey checkbox order untick',
    text: t('Floors follow the building order. The main stages are carpentry, then steel, then concrete, and the next floor starts after the concrete of the floor below. Other stages, like walls or electrical, wait for all main stages on that floor. Hover a locked floor to see what it needs.'),
    views: ['management'],
    roles: MANAGERS,
  },
  {
    id: 'stage-add',
    question: t('How do I add or change a stage?'),
    keywords: 'new edit delete rename dates order reorder move drag remove stages',
    text: t('Open “Project management” and click the building. “Add stage” adds one, “Edit” changes its name and dates, and the arrows or the drag handle change the order.'),
    views: ['management'],
    roles: MANAGERS,
  },
  {
    id: 'stage-weight',
    question: t('How is the progress calculated?'),
    keywords: 'weight percent progress stage count share calculate wrong total',
    text: t('Every stage has a weight: a stage with 20 counts twice as much as one with 10. The standard stages start with their usual share of the cost of a building, 100 together. Bigger buildings count more. Change a weight with “Edit” on the stage in “Project management”.'),
    views: ['management', 'reports'],
  },
  {
    id: 'site-works',
    question: t('Where do I record roads, fences and landscaping?'),
    keywords: 'site works stage garden wall outside whole',
    text: t('Open “Project management” and click “Site works”. These stages belong to the whole site, so each one has a single finished checkbox instead of floors.'),
    views: ['management'],
    roles: MANAGERS,
  },
  {
    id: 'cost-record',
    question: t('How do I record money spent?'),
    keywords: 'add cost expense payment pay spending spent invoice bill',
    steps: [
      t('Open “Project management” and click the building.'),
      t('Click “Add cost” on the stage the money was spent on.'),
      t('Write the amount and save.'),
    ],
    note: t('This is the money really spent. The planned cost goes in “Cost & quantity estimation”.'),
    views: ['management', 'estimation'],
    roles: MANAGERS,
  },
  {
    id: 'cost-delete',
    question: t('How do I delete a wrong cost?'),
    keywords: 'cost expense wrong mistake remove correct undo list spent',
    steps: [
      t('Open “Project management” and click the building.'),
      t('Click the amount under “Spent” on the stage. All its costs are listed.'),
      t('Click the red button next to the wrong cost, then “Delete”.'),
    ],
    note: t('Engineers can delete the costs they recorded, the company admin all of them. A stage or building with costs can’t be deleted.'),
    views: ['management'],
    roles: MANAGERS,
  },

  // ---- Estimation ----
  {
    id: 'estimate-add',
    question: t('How do I set the project budget?'),
    keywords: 'estimate estimation items item quantity unit price bill quantities boq materials planned cost',
    steps: [
      t('Open “Cost & quantity estimation”.'),
      t('Add each item with its quantity, unit and unit cost.'),
      t('The budget is calculated for you: all items plus the contingency.'),
    ],
    views: ['estimation', 'overview'],
    roles: MANAGERS,
  },
  {
    id: 'contingency',
    question: t('What is the contingency?'),
    keywords: 'percent percentage reserve extra unexpected rate',
    text: t('It is extra money for the unexpected, as a percentage of the estimated cost. With $100,000 of items and 10% contingency, the budget is $110,000. You can see the rate in “Cost & quantity estimation”; engineers and company admins can change it, from 0 to 50%.'),
    views: ['estimation'],
  },

  // ---- Reports ----
  {
    id: 'report-read',
    question: t('Where do I read the reports?'),
    keywords: 'see open view find show report daily site read',
    text: t('In “All projects”, open the project and go to “Reports”. The newest reports are listed there with their date, author and stage.'),
    views: ['reports', 'overview'],
    employees: true,
  },
  {
    id: 'report-write',
    question: t('How do I write a site report?'),
    keywords: 'publish daily create add new reports owner photo photos picture camera image',
    steps: [
      t('Open “Reports”.'),
      t('Fill in the date, title, stage and text. “Add photos” takes up to 10 photos.'),
      t('Click “Publish report”. Everyone who can open the project can read it on the same page.'),
    ],
    note: t('On your own reports you can add or delete photos later, or delete the whole report.'),
    views: ['reports'],
    roles: REPORT_WRITERS,
  },
  {
    id: 'report-pdf',
    question: t('How do I make a PDF report?'),
    keywords: 'pdf print export send client download paper progress report',
    steps: [
      t('Open “Reports” and click “PDF report”.'),
      t('Choose the dates, and if the photos and the costs are shown.'),
      t('Click “Save as PDF”, and choose “Save as PDF” as the printer.'),
    ],
    note: t('It has the progress of every building and the site reports of these dates.'),
    views: ['reports'],
  },
  {
    id: 'plans',
    question: t('How do I open a plan?'),
    keywords: 'pdf plan plans drawing drawings blueprint autocad dwg floor open phone',
    text: t('Open “Plans” in the project and press the plan. It opens in a new tab as a PDF, on a phone too.'),
    views: ['plans'],
    employees: true,
  },
  {
    id: 'plan-add',
    question: t('How do I add a plan?'),
    keywords: 'pdf plan upload add drawing drawings autocad dwg revit export',
    steps: [t('Open “Plans” in the project and click “Add plan”.'), t('Choose a PDF file, up to 50 MB.'), t('Give it a clear name, for example “Ground floor, electrical”, then save.')],
    note: t('A DWG file can’t be opened here. Export it as PDF from AutoCAD first.'),
    views: ['plans'],
    roles: MANAGERS,
  },
  {
    id: 'cpi-spi',
    question: t('What do CPI and SPI mean?'),
    keywords: 'index cost schedule performance earned value ev pv ac eac',
    text: t('CPI is about money and SPI about time. 1.00 means exactly on plan. Below 1 is bad: CPI 0.90 means you get $0.90 of work for each $1 spent, and SPI 0.90 means 90% of the work planned by today is done. Above 1 is better than planned.'),
    views: ['reports', 'management'],
  },
  {
    id: 'forecast',
    question: t('How is the forecast finish calculated?'),
    keywords: 'late delay date end prediction finish forecast cost',
    text: t('It takes the speed so far and assumes the rest of the work goes at the same speed. The forecast cost works the same way, with the money spent so far. Both get better when floors and costs are kept up to date.'),
    views: ['reports', 'management'],
  },

  // ---- Attendance ----
  {
    id: 'project-employees',
    question: t('How do I choose who sees a project?'),
    keywords: 'employee employees worker workers project permission access assign add remove see choose site',
    steps: [
      t('Open “Attendance” in the project and click “Choose employees”.'),
      t('Select the employees who work on this project, then save.'),
    ],
    note: t('An employee only sees the projects they are on, and can only check in there. The company admin can also choose the projects of one employee in “Team”.'),
    views: ['attendance', 'team'],
    roles: MANAGERS,
  },
  {
    id: 'attendance-qr',
    question: t('How do I record the attendance of the workers?'),
    keywords: 'qr code create today daily print scan check in out hours presence employees',
    steps: [
      t('Open “Attendance” in the project and click “Create QR code”. It is valid for one day.'),
      t('Print it, or show it on a screen at the entrance.'),
      t('Each worker scans it when they arrive and when they leave. The name appears on this page within a few seconds.'),
    ],
    note: t('If the name is not the person in front of you, delete that row.'),
    views: ['attendance'],
    roles: MANAGERS,
  },
  {
    id: 'attendance-hand',
    question: t('I forgot the QR code. How do I record the attendance?'),
    keywords: 'by hand manual write times missing correct change wrong check out in employees day',
    steps: [
      t('Open “Attendance” and choose the day.'),
      t('Search for the employees, or select everyone, and click “Record by hand”.'),
      t('Write the start and the end of work, then save.'),
    ],
    note: t('The pencil next to a name corrects one person. “Left and came back” adds a second time, and an end like 04:00 is on the next day.'),
    views: ['attendance'],
    roles: MANAGERS,
  },
  {
    id: 'attendance-late',
    question: t('How do I see who is late?'),
    keywords: 'late delay early work hours start end time absent missing not here',
    text: t('In “Attendance”, save the work hours of the project once. Whoever checks in after the start is marked with how late they are, and “Late” above the list shows only them. “Not here” shows who did not come.'),
    views: ['attendance'],
    roles: MANAGERS,
  },
  {
    id: 'attendance-scan',
    question: t('How do I check in and out?'),
    keywords: 'attendance qr code scan arrive leave start end work day hours phone camera',
    steps: [
      t('Open “Attendance” on your phone and press “Scan QR code”.'),
      t('Take a photo of the code at the entrance, then press “Check in”.'),
      t('Scan the code again when you leave and press “Check out”.'),
    ],
    note: t('Your days and hours are in “Attendance”. If you leave and come back, scan again and press “Check in again”: the time between is not counted.'),
    views: ['attendance', 'overview'],
    roles: ['EMPLOYEE'],
  },

  // ---- Alerts ----
  {
    id: 'alerts',
    question: t('When do I get an alert?'),
    keywords: 'alerts warning critical notification problem over budget behind late',
    text: t('The “Alerts” page checks the project for you. It warns when the budget is passed or 90% used, a stage is late or clearly behind plan, the forecast cost is above the budget, or the forecast finish is more than 7 days late. An alert goes away when its cause is fixed.'),
    views: ['alerts'],
  },

  // ---- Team ----
  {
    id: 'team-add',
    question: t('How do I add someone to my team?'),
    keywords: 'account user employee engineer worker invite new login create member',
    steps: [
      t('Open “Team” and click “Add account”.'),
      t('Write the name and email, choose a role and set a password. For an employee, also select their projects.'),
      t('Give the person the login details. The password is not shown again.'),
    ],
    views: ['team', 'overview'],
    roles: COMPANY_ADMIN,
  },
  {
    id: 'payroll',
    question: t('How do I calculate the pay of the workers?'),
    keywords: 'payroll salary wage pay money hour hourly day daily month excel worker employee total',
    steps: [
      t('Open “Payroll” and select the employees who earn the same.'),
      t('Click “Set the pay”, choose “Per day” or “Per hour”, and write the amount.'),
      t('The total of the month comes from the attendance. “Download Excel” makes a file of it.'),
      t('When you have paid, press “Close the month”, so the numbers can’t change anymore.'),
    ],
    note: 'Per day pays whole and half days: under 4 hours is half a day, under 1 hour is not paid. Change this in “Rules for a day”. Per hour pays the time between check-in and check-out. A new pay counts from the shown month on and doesn’t change the months before.',
    views: ['payroll', 'team'],
    roles: COMPANY_ADMIN,
  },
  {
    id: 'payroll-missing',
    question: t('Why are some hours not paid?'),
    keywords: 'payroll missing hours check out without not paid zero pay wrong',
    text: t('The employee forgot to check out, so the time is not known. Open “Attendance” in the project, choose the day, and write the time with the pencil next to the name. The payroll is right after that. If the project is archived, bring it back first.'),
    views: ['payroll'],
    roles: COMPANY_ADMIN,
  },
  {
    id: 'language',
    question: t('How do I change the language?'),
    keywords: 'language english turkish arabic translate türkçe العربية',
    text: t('Choose English, Turkish or Arabic next to “Log out” or on the login page. It is kept in this browser, so everyone chooses their own. Names and texts that people wrote stay as they are.'),
    views: [],
  },
  {
    id: 'currency',
    question: t('How do I change the currency?'),
    keywords: 'currency dollar euro lira turkish money sign usd try eur',
    text: t('The company admin chooses it in “Team”, under “Currency”. It counts for all costs, budgets and pay of the company. The amounts are not converted.'),
    views: ['team', 'estimation'],
    roles: COMPANY_ADMIN,
  },
  {
    id: 'roles',
    question: t('What can each role do?'),
    keywords: 'permission permissions rights access admin engineer employee owner allowed cannot see button missing',
    steps: [
      t('Company admin: everything, also the accounts in “Team” and the pay in “Payroll”.'),
      t('Engineer: projects, buildings, stages, costs, estimation, 3D files, plans, reports, attendance, and which employees are on a project.'),
      t('Employee (site worker): only on their projects, records their attendance, reads the reports and opens the plans.'),
      t('Owner (the client): sees their own projects and can write reports on them.'),
    ],
    note: t('If a button is missing, your role can’t use it.'),
    views: ['team', 'overview'],
    employees: true,
  },
  {
    id: 'password',
    question: t('I forgot my password. What now?'),
    keywords: 'reset change login log in lost password account',
    text: t('Only your company admin can set a new password: in “Team”, they use the reset button next to the account. The old password stops working right away.'),
    views: ['team'],
    employees: true,
  },

  {
    id: 'ai-messages',
    question: t('How do the AI messages work?'),
    keywords: 'ai assistant chat limit package used up left month question',
    text: t('Your company has a package of AI messages, and each answer of the AI uses one. Ready answers are free. In “Team”, the company admin sees how many are left and sets how many each person may use per month. If someone has used theirs up, press the number under “AI this month” and give more, or press “Reset to 0”. When they are used up, the chat still gives ready answers.'),
    views: ['team', 'overview'],
    employees: true,
  },

  // ---- Platform admin ----
  {
    id: 'ai-package',
    question: t('How do I add AI messages to a company?'),
    keywords: 'ai package renew paid payment price profit cost messages',
    steps: [
      t('In “Companies”, open the company.'),
      t('Click “Add package” and write the number of messages and the price.'),
    ],
    note: t('The messages are added to what is left. You also see the payments, the estimated cost and your profit there.'),
    views: ['companies'],
    roles: PLATFORM_ADMIN,
  },
  {
    id: 'company-add',
    question: t('How do I add a company?'),
    keywords: 'new create company admin',
    steps: [
      t('Open “Companies” and click “Add company”.'),
      t('Write the company name and the name, email and password of its first admin.'),
      t('Give the admin the login details. They add their own team.'),
    ],
    views: ['companies'],
    roles: PLATFORM_ADMIN,
  },
  {
    id: 'company-stop',
    question: t('How do I block a company?'),
    keywords: 'stop restart pause delete remove disable',
    text: t('In “Companies”, click “Stop”. “Restart” opens it again, and nothing is lost. “Delete” removes the company for good.'),
    views: ['companies'],
    roles: PLATFORM_ADMIN,
  },
];
