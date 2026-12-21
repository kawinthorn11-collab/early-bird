# Apply the target pitch contour to Kokoro's uncompressed speech in the
# contrastive exercises. Timings are seconds at speed 0.95 with 150 ms padding.
# If the wording or voice changes, retime the targets and audition before rebuilding.
# pip install praat-parselmouth
import numpy as np, parselmouth as pm
from parselmouth.praat import call

curves={
 # Are you leaving soon? (am_michael, rehearsal P01)
 'partner-P01-1-1':[(.94,148),(1.05,112),(1.15,104),(1.31,108),(1.37,111),(1.43,130),(1.5,163),(1.56,177),(1.63,178)],
 'P01-2':[(0.54,141),(.68,131),(.79,118),(.85,126),(.95,164),(1.05,184),(1.17,185)],
 'P01-3':[(0.4,130),(.62,153),(.73,122),(.8,121),(.9,160),(1.02,192),(1.10,190)],
 'P01-4':[(.5,129),(.74,119),(.84,130),(1.05,165),(1.18,170),(1.28,125),(1.36,121),(1.57,164),(1.66,162),(1.8,133),(2.05,92),(2.25,90)],
 'P01-6':[(.45,133),(.63,140),(.8,114),(.87,123),(1.05,177),(1.19,175),(1.28,133),(1.4,125),(1.6,108),(1.76,163),(1.88,175)],
 'P14-1':[(.43,141),(.61,145),(.76,158),(.87,112),(.94,108),(1.06,153),(1.12,164),(1.26,115),(1.42,127)],
 'P21-1':[(.37,137),(.49,129),(.58,138),(.69,197),(.76,189),(.86,142),(.95,165),(1.15,103),(1.25,94)],
}
def shape_samples(data,rate,key):
 s=pm.Sound(data,rate)
 manipulation=call(s,'To Manipulation',.01,70,330)
 tier=call(manipulation,'Extract pitch tier')
 curve=curves[key]
 call(tier,'Remove points between',curve[0][0],curve[-1][0])
 for x,y in curve:call(tier,'Add point',x,y)
 call([tier,manipulation],'Replace pitch tier')
 return call(manipulation,'Get resynthesis (overlap-add)').values[0]
