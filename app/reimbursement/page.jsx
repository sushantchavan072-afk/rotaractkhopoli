import {Reimbursement} from '../../components/pages';
import {pageMeta} from '../../lib/seo';

export const metadata = { ...pageMeta('/reimbursement', 'Reimbursement claim', 'Members of Rotaract Club of Khopoli: send a bill to be paid back for club expenses.'), robots: { index: false } };
export default function Page(){ return <Reimbursement/>; }
