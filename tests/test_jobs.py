import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from jobs import Board, parse_resume, export, score, clean, DEFAULT
from docx import Document
from openpyxl import load_workbook


class Cases(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.call = Board(Path(folder.name)/'test.db').call
        self.job = dict(title='视觉算法工程师', company='样例', city='武汉', salary='15-25K',
                        detail='Python, OpenCV, PyTorch',url='https://www.zhipin.com/job_detail/Q1.html?x=8')

    def test_duplicates(self):
        self.call('import', {'jobs':[self.job]})
        self.call('update',dict(stage='已发简历',note='V1',id=1))
        self.job.update(url=self.job['url']+'2',detail='详细要求')
        self.assertEqual(self.call('import', {'jobs':[self.job]})['added'],0)
        row=self.call('state',{})['jobs'][0]
        self.assertEqual((row['stage'],row['note'],row['detail']),('已发简历','V1','详细要求'))
        self.assertFalse(self.call('delete',{'id':1})['jobs'])

    def test_bad_link_rollback(self):
        with self.assertRaises(ValueError):
            self.call('import',{'jobs':[self.job,dict(title='x',url='javascript:alert(1)')]})
        self.assertFalse(self.call('state',{})['jobs'])

    def test_scoring(self):
        p=DEFAULT | dict(roles='算法工程师',skills='Python,PyTorch,OpenCV',city='武汉',salary=20)
        j=clean(self.job)
        self.assertEqual(score(j,p)['points'],95)
        for k,v in [('city','广州'),('exclude','样例'),('salary',26)]:
            self.assertTrue(score(j,p|{k:v})['warnings'])
        self.assertFalse(score(j,p|dict(experience='应届'))['warnings'])

    def test_resume(self):
        doc=Document()
        doc.add_table(rows=1,cols=1).cell(0,0).text='Python 开发'
        buf=io.BytesIO()
        doc.save(buf)
        self.assertEqual(parse_resume('a.docx',buf.getvalue())['skills'],'Python')
        self.assertEqual(parse_resume('a.txt',b'JavaScript')['skills'],'JavaScript')

    def test_xlsx(self):
        self.call('import',{'jobs':[dict(title='=1+1')]})
        book=load_workbook(io.BytesIO(export(self.call('state',{})['jobs'])))
        self.assertEqual(book.active['A2'].data_type,'s')

    def test_ai(self):
        self.call('import',{'jobs':[self.job]})
        with self.assertRaises(ValueError):
            self.call('ai',dict(id=1))
        self.call('profile',dict(resume='Python'))
        with patch('jobs.http.client.HTTPConnection') as conn:
            reply=conn.return_value.getresponse.return_value
            reply.status=200
            reply.read.return_value=b'{"response":"match"}'
            self.assertEqual(self.call('ai',dict(id=1))['text'],'match')
            conn.assert_called_once_with('127.0.0.1',11434,timeout=100)
